import * as cheerio from "cheerio";
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";

export interface RedNotePost {
  id: string;
  title: string;
  description: string;
  images: string[];
  author?: string;
  url: string;
  scrapedAt: string;
  source: "rednote-html";
}

export interface RedNoteMetadata {
  url: string;
  title: string;
  scrapedAt: string;
  extractedData?: {
    title: string;
    content: string;
    author: string;
    likes: string;
  };
  images?: string[];
}

export class RedNotePreprocessor {
  /**
   * Process a directory containing HTML files and their metadata
   */
  static processDirectory(directoryPath: string): RedNotePost[] {
    const files = readdirSync(directoryPath);
    const htmlFiles = files.filter((file) => file.endsWith(".html"));
    const posts: RedNotePost[] = [];

    for (const htmlFile of htmlFiles) {
      try {
        const post = this.processHTMLFile(directoryPath, htmlFile);
        if (post) {
          posts.push(post);
        }
      } catch (error) {
        console.error(`Error processing ${htmlFile}:`, error);
      }
    }

    return posts;
  }

  /**
   * Process raw HTML content and extract post information
   */
  static processHTML(htmlContent: string, url?: string): RedNotePost | null {
    // Extract post information directly from HTML content
    const title = this.extractTitle(htmlContent);
    const description = this.extractDescription(htmlContent);
    const images = this.extractImages(htmlContent);
    const author = this.extractAuthor(htmlContent);
    const extractedUrl = this.extractUrl(htmlContent) || url || "";

    // Generate ID from URL or use a timestamp-based ID
    const id = this.extractIdFromUrl(extractedUrl) || `rednote-${Date.now()}`;

    if (!title && !description) {
      return null;
    }

    return {
      id,
      title: title || "",
      description: description || "",
      images: images || [],
      author,
      url: extractedUrl,
      scrapedAt: new Date().toISOString(),
      source: "rednote-html",
    };
  }

  /**
   * Process a single HTML file and extract post information
   */
  static processHTMLFile(
    directoryPath: string,
    htmlFileName: string
  ): RedNotePost | null {
    const htmlFilePath = join(directoryPath, htmlFileName);
    const metadataFilePath = join(
      directoryPath,
      htmlFileName.replace(".html", "_metadata.json")
    );

    // Read HTML file
    const htmlContent = readFileSync(htmlFilePath, "utf-8");

    // Read metadata file if it exists
    let metadata: RedNoteMetadata | null = null;
    try {
      if (statSync(metadataFilePath).isFile()) {
        const metadataContent = readFileSync(metadataFilePath, "utf-8");
        metadata = JSON.parse(metadataContent);
      }
    } catch (error) {
      console.warn(`No metadata file found for ${htmlFileName}`);
    }

    // Extract post information
    const title = this.extractTitle(htmlContent, metadata);
    const description = this.extractDescription(htmlContent, metadata);
    const images = this.extractImages(htmlContent, metadata);
    const author = this.extractAuthor(htmlContent, metadata);
    const url = this.extractUrl(htmlContent, metadata);

    // Generate ID from URL or filename
    const id = this.extractIdFromUrl(url) || htmlFileName.replace(".html", "");

    if (!title && !description) {
      console.warn(`No content found in ${htmlFileName}`);
      return null;
    }

    return {
      id,
      title: title || "",
      description: description || "",
      images: images || [],
      author,
      url: url || "",
      scrapedAt: metadata?.scrapedAt || new Date().toISOString(),
      source: "rednote-html",
    };
  }

  /**
   * Extract title from HTML content
   */
  private static extractTitle(
    htmlContent: string,
    metadata?: RedNoteMetadata | null
  ): string {
    // First try metadata
    if (metadata?.extractedData?.title) {
      return metadata.extractedData.title;
    }
    if (metadata?.title) {
      return metadata.title;
    }

    const $ = cheerio.load(htmlContent);

    // Try to find title in detail-title div
    const detailTitle = $("#detail-title.title").text().trim();
    if (detailTitle) {
      return detailTitle;
    }

    // Try HTML title tag (remove " - 小红书" suffix)
    const htmlTitle = $("title").text().trim();
    if (htmlTitle) {
      return htmlTitle.replace(/ - 小红书$/, "").trim();
    }

    // Try og:title meta tag
    const ogTitle = $('meta[property="og:title"]').attr("content");
    if (ogTitle) {
      return ogTitle.replace(/ - 小红书$/, "").trim();
    }

    return "";
  }

  /**
   * Extract description from HTML content
   */
  private static extractDescription(
    htmlContent: string,
    metadata?: RedNoteMetadata | null
  ): string {
    // First try to get full content from HTML
    const $ = cheerio.load(htmlContent);

    // Try to find full description in detail-desc div
    const detailDesc = $("#detail-desc.desc .note-text");
    if (detailDesc.length > 0) {
      let fullText = "";
      detailDesc.each((_, element) => {
        const text = $(element).text().trim();
        if (text) {
          fullText += text + "\n";
        }
      });
      if (fullText.trim()) {
        return fullText.trim();
      }
    }

    // Try to extract from embedded JSON data
    const jsonMatch = htmlContent.match(/"desc":"([^"]+)"/);
    if (jsonMatch && jsonMatch[1]) {
      const decoded = jsonMatch[1]
        .replace(/\\n/g, "\n")
        .replace(/\\t/g, "\t")
        .replace(/\\"/g, '"')
        .replace(/\\\//g, "/");
      if (decoded && decoded.length > 10) {
        return decoded;
      }
    }

    // Try meta description as fallback
    const metaDesc = $('meta[name="description"]').attr("content");
    if (metaDesc && metaDesc.length > 10) {
      return metaDesc
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"');
    }

    // Use metadata as last resort (might be truncated)
    if (metadata?.extractedData?.content) {
      return metadata.extractedData.content;
    }

    return "";
  }

  /**
   * Extract images from HTML content and metadata
   */
  private static extractImages(
    htmlContent: string,
    metadata?: RedNoteMetadata | null
  ): string[] {
    const images: string[] = [];
    const imageSet = new Set<string>();

    // First try metadata images (most reliable)
    if (metadata?.images && Array.isArray(metadata.images)) {
      metadata.images.forEach((img) => {
        if (img && typeof img === "string" && this.isValidImageUrl(img)) {
          imageSet.add(img);
        }
      });
    }

    const $ = cheerio.load(htmlContent);

    // Extract from meta og:image tags
    $('meta[property="og:image"]').each((_, element) => {
      const imageUrl = $(element).attr("content");
      if (imageUrl && this.isValidImageUrl(imageUrl)) {
        imageSet.add(imageUrl);
      }
    });

    // Extract from swiper slide images
    $(".swiper-slide img").each((_, element) => {
      const src = $(element).attr("src");
      if (src && this.isValidImageUrl(src)) {
        imageSet.add(src);
      }
    });

    // Extract from any img tags with xiaohongshu CDN URLs
    $("img").each((_, element) => {
      const src = $(element).attr("src");
      if (src && this.isValidImageUrl(src)) {
        imageSet.add(src);
      }
    });

    // Extract from embedded JSON data
    const jsonImageMatches = htmlContent.match(
      /"url":"(http[^"]*(?:sns-webpic-qc\.xhscdn\.com|picasso-static\.xiaohongshu\.com)[^"]*)"/g
    );
    if (jsonImageMatches) {
      jsonImageMatches.forEach((match) => {
        const urlMatch = match.match(/"url":"([^"]+)"/);
        if (urlMatch && urlMatch[1]) {
          const url = urlMatch[1].replace(/\\u002F/g, "/");
          if (this.isValidImageUrl(url)) {
            imageSet.add(url);
          }
        }
      });
    }

    // Filter to only include actual post content images, excluding profile photos and UI icons
    return Array.from(imageSet).filter((url) =>
      url.includes("sns-webpic-qc.xhscdn.com")
    );
  }

  /**
   * Extract author from HTML or metadata
   */
  private static extractAuthor(
    htmlContent: string,
    metadata?: RedNoteMetadata | null
  ): string | undefined {
    // Try metadata first
    if (metadata?.extractedData?.author) {
      return metadata.extractedData.author;
    }

    // Try to extract from HTML
    const $ = cheerio.load(htmlContent);

    // Look for author in embedded JSON
    const authorMatch = htmlContent.match(/"nickname":"([^"]+)"/);
    if (authorMatch && authorMatch[1]) {
      return authorMatch[1];
    }

    // Look for author in user info sections
    const userNameMatch = htmlContent.match(/"nick_name":"([^"]+)"/);
    if (userNameMatch && userNameMatch[1]) {
      return userNameMatch[1];
    }

    return undefined;
  }

  /**
   * Extract URL from HTML or metadata
   */
  private static extractUrl(
    htmlContent: string,
    metadata?: RedNoteMetadata | null
  ): string {
    if (metadata?.url) {
      return metadata.url;
    }

    // Try to extract from HTML meta tags
    const $ = cheerio.load(htmlContent);
    const ogUrl = $('meta[property="og:url"]').attr("content");
    if (ogUrl) {
      return ogUrl;
    }

    // Try to extract canonical URL
    const canonicalUrl = $('link[rel="canonical"]').attr("href");
    if (canonicalUrl) {
      return canonicalUrl;
    }

    return "";
  }

  /**
   * Extract ID from URL
   */
  private static extractIdFromUrl(url: string): string | null {
    if (!url) return null;

    // Extract from xiaohongshu explore URLs
    const match = url.match(/explore\/([a-f0-9_-]+)/i);
    if (match && match[1]) {
      return match[1];
    }

    return null;
  }

  /**
   * Check if URL is a valid image URL
   */
  private static isValidImageUrl(url: string): boolean {
    if (!url || typeof url !== "string") return false;

    // Check for xiaohongshu CDN domains
    if (!url.includes("xhscdn.com") && !url.includes("xiaohongshu.com")) {
      return false;
    }

    // Check for common image file patterns or CDN patterns
    return (
      url.includes("webp") ||
      url.includes("jpg") ||
      url.includes("jpeg") ||
      url.includes("png") ||
      url.includes("notes_pre_post") ||
      url.includes("comment")
    );
  }

  /**
   * Filter posts that are likely related to housing/sublease
   */
  static filterHousingPosts(posts: RedNotePost[]): RedNotePost[] {
    const housingKeywords = [
      // English keywords
      "rent",
      "rental",
      "lease",
      "sublease",
      "sublet",
      "apartment",
      "house",
      "room",
      "bedroom",
      "studio",
      "condo",
      "townhouse",
      "roommate",
      "housing",
      "available",
      "move",
      "relocate",

      // Chinese keywords
      "出租",
      "租房",
      "房屋",
      "公寓",
      "卧室",
      "室友",
      "搬家",
      "租金",
      "房间",
      "户型",
      "装修",
      "入住",
      "车位",
      "便利",
      "超市",
      "学区",
      "交通",
      "地铁",
      "公交",
      "分租",
      "合租",
      "整租",
      "短租",
      "长租",
      "月租",
      "押金",
      "水电",
      "网费",
      "bed",
      "bath",
      "sq ft",
      "sqft",
      "sq.ft",
      "square feet",
      "parking",
      "utilities",
      "included",
      "furnished",
      "unfurnished",
      "laundry",
      "gym",
      "pool",
      "balcony",
      "patio",
      "yard",
      "garden",
      "pets allowed",
      "no pets",
    ];

    // Add seeking/looking/ISO filter
    const seekingKeywords = [
      "seeking",
      "looking for",
      "iso",
      "want to rent",
      "求租",
      "找房",
      "找租",
      "找室友",
      "need a room",
      "need housing",
      "求室友",
      "求房",
      "求合租",
      "求短租",
      "求sublet",
      "求sublease",
    ];

    return posts
      .filter((post) => {
        const searchText = `${post.title} ${post.description}`.toLowerCase();
        // If any seeking keyword is present, skip this post
        if (seekingKeywords.some((keyword) => searchText.includes(keyword))) {
          return false;
        }
        // Otherwise, must match a housing keyword
        return housingKeywords.some((keyword) =>
          searchText.includes(keyword.toLowerCase())
        );
      })
      .map((post) => ({
        ...post,
        images: Array.from(new Set(post.images)), // Deduplicate by exact URL
      }));
  }
}

export default RedNotePreprocessor;
