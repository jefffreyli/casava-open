"use client";

import React, { useState, FormEvent, useEffect } from "react";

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

export default function RssManagerPage() {
  const [url, setUrl] = useState<string>("");
  const [createdFeeds, setCreatedFeeds] = useState<CreatedFeed[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedFeedId, setSelectedFeedId] = useState<string | null>(null);
  const [feedItems, setFeedItems] = useState<RssItem[]>([]);
  const [isFeedLoading, setIsFeedLoading] = useState<boolean>(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    setSelectedFeedId(null);
    setFeedItems([]);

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

      const newFeed = {
        feedId: data.feedId,
        rssFeedUrl: data.rssFeedUrl,
        originalUrl: data.originalUrl,
      };
      setCreatedFeeds((prevFeeds) => [...prevFeeds, newFeed]);
      setUrl("");
      handleViewFeed(newFeed.feedId, newFeed.rssFeedUrl); // Optionally load the new feed immediately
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

  const handleViewFeed = async (feedId: string, feedUrl: string) => {
    setSelectedFeedId(feedId);
    setIsFeedLoading(true);
    setFeedError(null);
    setFeedItems([]);

    try {
      const response = await fetch(feedUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch feed: ${response.statusText}`);
      }
      const xmlText = await response.text();

      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlText, "application/xml");

      const errorNode = xmlDoc.querySelector("parsererror");
      if (errorNode) {
        console.error("Error parsing XML:", errorNode.textContent);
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
        const guid = itemNode.querySelector("guid")?.textContent || link;
        items.push({ title, link, description, pubDate, guid });
      });
      setFeedItems(items);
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
  };

  return (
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
            placeholder="e.g., https://newyork.craigslist.org/d/sublets-temporary/search/sub"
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
                    selectedFeedId === feed.feedId ? "#e7f3ff" : "transparent",
                }}
              >
                <p style={{ margin: "0 0 5px 0" }}>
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
                <p style={{ margin: "0 0 8px 0" }}>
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
                  onClick={() => navigator.clipboard.writeText(feed.rssFeedUrl)}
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
            {createdFeeds.find((f) => f.feedId === selectedFeedId)?.originalUrl}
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
              {feedItems.map((item, index) => (
                <li
                  key={item.guid || index}
                  style={{
                    border: "1px solid #ddd",
                    borderRadius: "4px",
                    padding: "15px",
                    marginBottom: "10px",
                    backgroundColor: "#f9f9f9",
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
                  <p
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
  );
}
