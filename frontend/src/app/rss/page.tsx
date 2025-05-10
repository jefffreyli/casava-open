"use client";

import React, { useState, FormEvent, useEffect, useCallback } from "react";

interface CreatedFeed {
  feedId: string;
  rssFeedUrl: string;
  originalUrl: string;
}

interface RssItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  guid: string;
}

interface CachedFeedItems {
  timestamp: number;
  items: RssItem[];
}

const FEED_CACHE_DURATION_MS = 5 * 60 * 1000; // Cache feed items for 5 minutes
const CREATED_FEEDS_CACHE_KEY = "rss-created-feeds"; // localStorage key for the list of created feeds

export default function RssManagerPage() {
  const [url, setUrl] = useState<string>("");
  const [createdFeeds, setCreatedFeeds] = useState<CreatedFeed[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedFeedId, setSelectedFeedId] = useState<string | null>(null);
  const [feedItems, setFeedItems] = useState<RssItem[]>([]);
  const [isFeedLoading, setIsFeedLoading] = useState<boolean>(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  // Load createdFeeds from localStorage on initial mount
  useEffect(() => {
    try {
      const cachedFeedsString = localStorage.getItem(CREATED_FEEDS_CACHE_KEY);
      if (cachedFeedsString) {
        const cachedFeeds: CreatedFeed[] = JSON.parse(cachedFeedsString);
        // Basic validation for the cached data
        if (
          Array.isArray(cachedFeeds) &&
          cachedFeeds.every(
            (feed) => feed.feedId && feed.rssFeedUrl && feed.originalUrl
          )
        ) {
          setCreatedFeeds(cachedFeeds);
        } else {
          localStorage.removeItem(CREATED_FEEDS_CACHE_KEY); // Clear invalid cache
        }
      }
    } catch (e) {
      console.warn("Error reading created feeds from localStorage:", e);
      localStorage.removeItem(CREATED_FEEDS_CACHE_KEY); // Clear potentially corrupted cache
    }
  }, []);

  // Update localStorage whenever createdFeeds changes
  useEffect(() => {
    try {
      localStorage.setItem(
        CREATED_FEEDS_CACHE_KEY,
        JSON.stringify(createdFeeds)
      );
    } catch (e) {
      console.warn("Error saving created feeds to localStorage:", e);
      // Handle potential storage full errors if necessary
    }
  }, [createdFeeds]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    if (!url) {
      setError("Please enter a Craigslist URL.");
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch("http://localhost:3001/api/rss/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create RSS feed.");
      }

      const newFeed: CreatedFeed = {
        feedId: data.feedId,
        rssFeedUrl: data.rssFeedUrl,
        originalUrl: data.originalUrl,
      };

      setCreatedFeeds((prevFeeds) => {
        const existingFeed = prevFeeds.find((f) => f.feedId === newFeed.feedId);
        if (existingFeed) {
          // If feedId somehow already exists, update it (though feedId should be unique)
          return prevFeeds.map((f) =>
            f.feedId === newFeed.feedId ? newFeed : f
          );
        }
        return [newFeed, ...prevFeeds]; // Add new feed to the top
      });
      setUrl("");
      handleViewFeed(newFeed.feedId, newFeed.rssFeedUrl);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unknown error occurred.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewFeed = useCallback(
    async (feedId: string, feedUrl: string) => {
      setSelectedFeedId(feedId);
      setIsFeedLoading(true);
      setFeedError(null);
      setFeedItems([]);

      const cacheKey = `rss-feed-items-${feedId}`;

      try {
        const cachedDataString = localStorage.getItem(cacheKey);
        if (cachedDataString) {
          const cachedData: CachedFeedItems = JSON.parse(cachedDataString);
          if (Date.now() - cachedData.timestamp < FEED_CACHE_DURATION_MS) {
            console.log(
              `[Feed View: ${feedId}] Serving items from localStorage cache.`
            );
            setFeedItems(cachedData.items);
            setIsFeedLoading(false);
            return;
          } else {
            localStorage.removeItem(cacheKey);
            console.log(
              `[Feed View: ${feedId}] Stale localStorage cache removed.`
            );
          }
        }
      } catch (e) {
        console.warn("Error reading items from localStorage cache:", e);
        localStorage.removeItem(cacheKey);
      }

      console.log(
        `[Feed View: ${feedId}] Fetching items from network: ${feedUrl}`
      );
      try {
        const response = await fetch(feedUrl);
        if (!response.ok) {
          const errorText = await response.text();
          console.error("Feed fetch error response:", errorText);
          try {
            const errorJson = JSON.parse(errorText);
            throw new Error(
              errorJson.error || `Failed to fetch feed: ${response.statusText}`
            );
          } catch (e) {
            throw new Error(
              `Failed to fetch feed: ${response.statusText}. Response not JSON. ` +
                errorText.substring(0, 100)
            );
          }
        }
        const xmlText = await response.text();

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "application/xml");

        const errorNode = xmlDoc.querySelector("parsererror");
        if (errorNode) {
          console.error("Error parsing XML:", errorNode.textContent);
          const errorTitle = xmlDoc.querySelector(
            "channel > item > title"
          )?.textContent;
          const errorDescription = xmlDoc.querySelector(
            "channel > item > description"
          )?.textContent;
          if (errorTitle && errorTitle.includes("Error")) {
            throw new Error(
              errorDescription ||
                "Failed to parse RSS feed XML (from backend error structure)."
            );
          }
          throw new Error("Failed to parse RSS feed XML.");
        }

        const items: RssItem[] = [];
        xmlDoc.querySelectorAll("item").forEach((itemNode) => {
          const title =
            itemNode.querySelector("title")?.textContent || "No title";
          const link = itemNode.querySelector("link")?.textContent || "#";
          const description =
            itemNode.querySelector("description")?.textContent ||
            "No description";
          const pubDate =
            itemNode.querySelector("pubDate")?.textContent ||
            new Date().toUTCString();
          const guid =
            itemNode.querySelector("guid")?.textContent ||
            link + new Date(pubDate).getTime();
          items.push({ title, link, description, pubDate, guid });
        });
        setFeedItems(items);

        try {
          const newCachedData: CachedFeedItems = {
            timestamp: Date.now(),
            items: items,
          };
          localStorage.setItem(cacheKey, JSON.stringify(newCachedData));
          console.log(`[Feed View: ${feedId}] Items cached to localStorage.`);
        } catch (e) {
          console.warn("Error saving items to localStorage cache:", e);
        }
      } catch (err) {
        if (err instanceof Error) {
          setFeedError(err.message);
        } else {
          setFeedError(
            "An unknown error occurred while fetching or parsing the feed."
          );
        }
      } finally {
        setIsFeedLoading(false);
      }
    },
    []
  );

  // This effect could be used to auto-load the last viewed feed,
  // but requires persisting `selectedFeedId` as well.
  // For now, clicking "View Items" after refresh will use the cached `createdFeeds`.
  // useEffect(() => {
  //   if (createdFeeds.length > 0 && !selectedFeedId) {
  //     // Optionally, auto-select the most recent feed from cache on page load
  //     // const mostRecentFeed = createdFeeds[0];
  //     // if (mostRecentFeed) {
  //     //   handleViewFeed(mostRecentFeed.feedId, mostRecentFeed.rssFeedUrl);
  //     // }
  //   }
  // }, [createdFeeds, selectedFeedId, handleViewFeed]);

  return (
    <>
      <style jsx global>{`
        .feed-item-description-container img.feed-item-image,
        .feed-item-description-container img {
          max-width: 150px;
          max-height: 100px;
          margin: 5px;
          border: 1px solid #eee;
          object-fit: cover;
          display: inline-block;
          vertical-align: top;
        }
        .feed-item-description-container {
          /* Styles for the container if needed */
        }
      `}</style>

      <div
        style={{
          maxWidth: "800px",
          margin: "auto",
          padding: "20px",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <h1>Create & View Craigslist RSS Feeds</h1>
        <form
          onSubmit={handleSubmit}
          style={{
            marginBottom: "30px",
            padding: "15px",
            border: "1px solid #ccc",
            borderRadius: "5px",
            backgroundColor: "#f9f9f9",
          }}
        >
          <div>
            <label
              htmlFor="craigslistUrl"
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: "bold",
              }}
            >
              Craigslist URL:
            </label>
            <input
              type="url"
              id="craigslistUrl"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="e.g., https://seattle.craigslist.org/d/sublets-temporary/search/sub"
              required
              style={{
                width: "100%",
                padding: "10px",
                marginBottom: "10px",
                boxSizing: "border-box",
                border: "1px solid #ddd",
                borderRadius: "4px",
              }}
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            style={{
              padding: "10px 20px",
              cursor: isLoading ? "not-allowed" : "pointer",
              backgroundColor: isLoading ? "#ccc" : "#007bff",
              color: "white",
              border: "none",
              borderRadius: "4px",
            }}
          >
            {isLoading ? "Creating..." : "Create & View RSS Feed"}
          </button>
        </form>

        {error && (
          <p
            style={{
              color: "red",
              marginTop: "15px",
              backgroundColor: "#ffebee",
              border: "1px solid #ffcdd2",
              padding: "10px",
              borderRadius: "4px",
            }}
          >
            Error: {error}
          </p>
        )}

        {createdFeeds.length > 0 && (
          <div style={{ marginTop: "30px" }}>
            <h2>Your Created RSS Feeds:</h2>
            <ul style={{ listStyleType: "none", padding: 0 }}>
              {createdFeeds.map((feed) => (
                <li
                  key={feed.feedId}
                  style={{
                    marginBottom: "15px",
                    padding: "10px",
                    border: "1px solid #eee",
                    borderRadius: "4px",
                    backgroundColor:
                      selectedFeedId === feed.feedId
                        ? "#e7f3ff"
                        : "transparent",
                  }}
                >
                  <p style={{ margin: "0 0 5px 0", wordBreak: "break-all" }}>
                    <strong>Original URL:</strong>{" "}
                    <a
                      href={feed.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#007bff" }}
                    >
                      {feed.originalUrl}
                    </a>
                  </p>
                  <p style={{ margin: "0 0 8px 0", wordBreak: "break-all" }}>
                    <strong>RSS Feed Link:</strong>{" "}
                    <a
                      href={feed.rssFeedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#007bff" }}
                    >
                      {feed.rssFeedUrl}
                    </a>
                  </p>
                  <button
                    onClick={() =>
                      navigator.clipboard.writeText(feed.rssFeedUrl)
                    }
                    style={{
                      padding: "6px 12px",
                      cursor: "pointer",
                      backgroundColor: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      marginRight: "10px",
                    }}
                  >
                    Copy RSS Link
                  </button>
                  <button
                    onClick={() => handleViewFeed(feed.feedId, feed.rssFeedUrl)}
                    disabled={isFeedLoading && selectedFeedId === feed.feedId}
                    style={{
                      padding: "6px 12px",
                      cursor: "pointer",
                      backgroundColor: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                    }}
                  >
                    {isFeedLoading && selectedFeedId === feed.feedId
                      ? "Loading Items..."
                      : "View Items"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {selectedFeedId && (
          <div
            style={{
              marginTop: "30px",
              borderTop: "2px solid #007bff",
              paddingTop: "20px",
            }}
          >
            <h3>
              Items for Feed:{" "}
              {
                createdFeeds.find((f) => f.feedId === selectedFeedId)
                  ?.originalUrl
              }
            </h3>
            {isFeedLoading && <p>Loading feed items...</p>}
            {feedError && (
              <p
                style={{
                  color: "red",
                  backgroundColor: "#ffebee",
                  border: "1px solid #ffcdd2",
                  padding: "10px",
                  borderRadius: "4px",
                }}
              >
                Error loading feed: {feedError}
              </p>
            )}
            {!isFeedLoading && !feedError && feedItems.length === 0 && (
              <p>No items found in this feed, or the feed is empty.</p>
            )}
            {feedItems.length > 0 && (
              <ul style={{ listStyleType: "none", padding: 0 }}>
                {feedItems.map((item) => (
                  <li
                    key={item.guid}
                    style={{
                      border: "1px solid #ddd",
                      borderRadius: "4px",
                      padding: "15px",
                      marginBottom: "10px",
                      backgroundColor: "#fff",
                    }}
                  >
                    <h4>
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: "#0056b3",
                          textDecoration: "none",
                          fontWeight: "bold",
                        }}
                      >
                        {item.title}
                      </a>
                    </h4>
                    <p
                      style={{
                        fontSize: "0.9em",
                        color: "#555",
                        margin: "5px 0",
                      }}
                    >
                      <small>
                        Published: {new Date(item.pubDate).toLocaleString()}
                      </small>
                    </p>
                    <div
                      className="feed-item-description-container"
                      style={{
                        fontSize: "0.95em",
                        color: "#333",
                        margin: "5px 0 0 0",
                      }}
                      dangerouslySetInnerHTML={{ __html: item.description }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}
