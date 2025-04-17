import React, { useState } from "react";
import { motion } from "framer-motion";

const WaitlistForm = () => {
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [step, setStep] = useState(1);

  const handleSubmit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, firstName, lastName }),
      });

      if (!response.ok) {
        throw new Error("Failed to join waitlist");
      }

      setIsSuccess(true);
    } catch (error) {
      console.error("Error joining waitlist:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = () => {
    if (firstName && lastName) {
      setStep(2);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
      className="w-full max-w-2xl mx-auto px-4"
    >
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-4">
          Join the Waitlist
        </h2>
        <p className="text-xl text-gray-600">
          Be the first to know when we launch. Get early access to our sublet
          hunting platform.
        </p>
      </div>

      {!isSuccess ? (
        <form onSubmit={handleSubmit} className="w-full">
          <div className="bg-white rounded-2xl p-6 shadow-lg">
            {step === 1 ? (
              <div className="flex gap-4">
                <div className="flex-grow flex gap-4">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-2/3 p-3 bg-gray-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                    required
                  />
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="w-1/3 p-3 bg-gray-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                    required
                  />
                </div>
                <motion.button
                  type="button"
                  onClick={handleNext}
                  className="bg-primary text-white font-bold py-3 px-6 rounded-xl uppercase whitespace-nowrap text-sm"
                  disabled={!firstName || !lastName}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Next
                </motion.button>
              </div>
            ) : (
              <div className="flex gap-4">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="flex-grow p-3 bg-gray-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                  required
                />
                <motion.button
                  type="submit"
                  className="bg-primary text-white font-bold py-3 px-6 rounded-xl uppercase whitespace-nowrap text-sm"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Processing..." : "Get Early Access"}
                </motion.button>
              </div>
            )}
          </div>
        </form>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="p-6 bg-green-50 rounded-2xl border border-green-100 text-center"
        >
          <h3 className="text-xl font-semibold text-green-700 mb-2">
            Thanks for joining!
          </h3>
          <p className="text-green-600">
            We'll let you know when we're ready. Keep an eye on your inbox!
          </p>
        </motion.div>
      )}
    </motion.div>
  );
};

export default WaitlistForm;
