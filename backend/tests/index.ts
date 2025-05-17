import {
  PrismaClient,
  ListingSource,
  ListingIntent,
  ContactMethod,
} from "@prisma/client";

const prisma = new PrismaClient();

// Create test users
const dummyUsers = [
  {
    id: "user-1",
    email: "user1@example.com",
    name: "Test User 1",
    emailVerified: new Date(),
    image: "https://example.com/avatar1.jpg",
  },
  // Add more test users
];

// Create test RSS feeds
const dummyRssFeeds = [
  {
    id: "feed-1",
    name: "Test Feed 1",
    feedId: "feed-id-1",
    craigslistUrl: "https://example.com/feed1",
    sourceType: "craigslist",
    userId: dummyUsers[0].id,
  },
  // Add more test feeds as needed
];

// Create test listings
const dummyListings = [
  {
    id: "listing-1",
    casavaId: "casava-1",
    sourceId: "source-1",
    title: "Test Listing 1",
    description: "Test description 1",
    addressStreet: "123 Test St",
    addressCity: "Test City",
    addressState: "TS",
    addressPostalCode: 12345,
    addressCountry: "Test Country",
    price: 1000,
    availableFrom: new Date(),
    availableTo: new Date(new Date().setMonth(new Date().getMonth() + 6)),
    rooms: 2,
    bathrooms: 1,
    amenities: ["wifi", "parking"],
    contactMethod: ContactMethod.EMAIL,
    images: ["https://example.com/image1.jpg"],
    parking: true,
    genderPreference: "any",
    postTime: new Date().toISOString(),
    postUrl: "https://example.com/listing1",
    source: ListingSource.craigslist,
    intent: ListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feedId: "feed-1",
  },
  // Add more test listings as needed
];

async function seedDatabase() {
  try {
    console.log("Starting database seeding...");

    // Create users first
    console.log("Creating users...");
    for (const user of dummyUsers) {
      await prisma.user.create({
        data: {
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerified: user.emailVerified,
          image: user.image,
        },
      });
      console.log(`Created user: ${user.email}`);
    }

    // Create RSS feeds
    console.log("Creating RSS feeds...");
    for (const feed of dummyRssFeeds) {
      await prisma.rssFeed.create({
        data: {
          id: feed.id,
          name: feed.name,
          feedId: feed.feedId,
          craigslistUrl: feed.craigslistUrl,
          sourceType: feed.sourceType,
          userId: feed.userId,
        },
      });
      console.log(`Created RSS feed: ${feed.name}`);
    }

    // Create listings
    console.log("Creating listings...");
    for (const listing of dummyListings) {
      await prisma.listing.create({
        data: listing,
      });
      console.log(`Created listing: ${listing.title}`);
    }

    console.log("Database seeding completed successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seeding function
seedDatabase();
