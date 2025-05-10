// backend/src/utils/simplePLimit.ts

/**
 * A simple concurrency limiter.
 * This function takes a concurrency number and returns a function that can be used to limit
 * the number of promises running concurrently.
 *
 * @param concurrency - The maximum number of promises to run at the same time.
 * @returns A function that takes a function to execute and its arguments, and returns a Promise.
 */
export function simplePLimit(concurrency: number) {
  // Validate that concurrency is a positive integer or Infinity.
  if (
    !(
      (Number.isInteger(concurrency) ||
        concurrency === Number.POSITIVE_INFINITY) &&
      concurrency > 0
    )
  ) {
    throw new TypeError(
      "Expected `concurrency` to be a positive integer or Infinity"
    );
  }

  // Queue to hold tasks waiting for execution.
  const queue: Array<() => Promise<unknown>> = [];
  // Counter for currently active tasks.
  let activeCount = 0;

  /**
   * Decrements activeCount and runs the next task in the queue if available.
   */
  const runNext = () => {
    activeCount--; // Decrement active count as a task has finished.
    // If there are tasks in the queue, execute the next one.
    if (queue.length > 0) {
      const task = queue.shift(); // Get the next task from the queue.
      if (task) {
        // Execute the task.
        // Using Promise.resolve().then() ensures the task is run in the next microtask tick.
        Promise.resolve()
          .then(task)
          .catch((error) => {
            // It's good practice to handle or at least log errors from queued tasks.
            // Depending on requirements, you might want to propagate this error
            // or handle it within the task itself.
            console.error("A queued task failed:", error);
            // Even if a task fails, we still need to try to run the next one.
            // If the task's own promise rejection isn't handled elsewhere,
            // it might lead to unhandled promise rejections.
          });
      }
    }
  };

  /**
   * Enqueues a function to be executed, respecting the concurrency limit.
   * @param fn - The function to execute.
   * @returns A Promise that resolves or rejects with the result of the function.
   */
  const enqueue = <T>(fn: () => Promise<T>): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      // Wrapper function for the task to manage activeCount and call runNext.
      const task = async () => {
        activeCount++; // Increment active count as a task is starting.
        try {
          const result = await fn(); // Execute the provided function.
          resolve(result); // Resolve the promise with the function's result.
        } catch (error) {
          reject(error); // Reject the promise if the function throws an error.
        } finally {
          runNext(); // Ensure runNext is called whether the task succeeds or fails.
        }
      };

      // If there's capacity, execute the task immediately.
      if (activeCount < concurrency) {
        Promise.resolve().then(task).catch(reject); // Catch potential synchronous errors in task setup
      } else {
        // Otherwise, add the task to the queue.
        // The task added to the queue is (() => Promise.resolve().then(task).catch(reject))
        // This ensures that when it's picked from the queue, it's properly executed as a promise.
        queue.push(() =>
          Promise.resolve()
            .then(task)
            .catch((error) => {
              // This catch is for errors during the execution of `task` when picked from queue.
              // If `task` itself rejects, this `reject` (from the outer Promise) will be called.
              reject(error);
            })
        );
      }
    });
  };

  /**
   * The limiter function that users will call.
   * It takes a function and its arguments, and returns a Promise that resolves
   * when the function has been executed according to the concurrency limit.
   */
  const limiter = <Arguments extends unknown[], ReturnType>(
    fn: (...args: Arguments) => PromiseLike<ReturnType> | ReturnType,
    ...args: Arguments
  ): Promise<ReturnType> => {
    // Enqueue the execution of the function with its arguments.
    // Type assertion is used because the simplified structure doesn't fully replicate p-limit's advanced typing.
    return enqueue(() => Promise.resolve(fn(...args))) as Promise<ReturnType>;
  };

  // Expose activeCount and pendingCount, similar to p-limit's API.
  Object.defineProperty(limiter, "activeCount", {
    get: () => activeCount,
    configurable: true, // Ensure properties can be reconfigured or deleted if necessary
    enumerable: true, // Ensure properties show up during enumeration (e.g., in for...in loops or Object.keys)
  });
  Object.defineProperty(limiter, "pendingCount", {
    get: () => queue.length,
    configurable: true,
    enumerable: true,
  });

  return limiter;
}
