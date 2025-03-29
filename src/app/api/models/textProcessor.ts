import { FacebookPost, ProcessedListing } from "@/types";
import { processFacebookPost } from "../services/nlpService";

/**
 * This file serves as an interface to the NLP processing capabilities
 * It can be extended to use different NLP models in the future
 */

export async function processText(
  post: FacebookPost
): Promise<ProcessedListing> {
  return processFacebookPost(post);
}

export async function batchProcessText(
  posts: FacebookPost[]
): Promise<ProcessedListing[]> {
  return Promise.all(posts.map((post) => processFacebookPost(post)));
}
