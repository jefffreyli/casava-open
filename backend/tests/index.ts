import {
  PrismaClient,
  ListingSource,
  ListingIntent,
  ContactMethod,
} from "@prisma/client";
import {
  StandardizedListing,
  ContactMethod as TypesContactMethod,
  ListingIntent as TypesListingIntent,
} from "../src/types/listing.types";
import { User } from "../src/types/user.types";
import { RssFeed } from "../src/types/rssFeed.types";

const prisma = new PrismaClient();

const dummyUsers: User[] = [
  {
    id: "user_1",
    email: "john.doe@example.com",
    firstName: "John",
    lastName: "Doe",
    rssFeeds: ["feed_1", "feed_2"],
    listings: ["CAS001", "CAS002"],
  },
  {
    id: "user_2",
    email: "jane.smith@example.com",
    firstName: "Jane",
    lastName: "Smith",
    rssFeeds: ["feed_1"],
    listings: ["CAS003"],
  },
];

const dummyRssFeeds: RssFeed[] = [
  {
    title: "San Francisco Apartments",
    link: "https://sfbay.craigslist.org/search/apa",
    description: "San Francisco Bay Area apartment listings",
    pubDate: new Date().toISOString(),
    guid: "feed_1",
  },
  {
    title: "San Francisco Housing",
    link: "https://sfbay.craigslist.org/search/hhh",
    description: "San Francisco Bay Area housing listings",
    pubDate: new Date().toISOString(),
    guid: "feed_2",
  },
];

const dummyListings: StandardizedListing[] = [
  {
    casava_id: "CAS001",
    source_id: "FB001",
    title: "Cozy Studio in Downtown",
    description: "Beautiful studio apartment in the heart of downtown",
    address: {
      street: "123 Main St",
      city: "San Francisco",
      state: "CA",
      postalCode: 94105,
      country: "USA",
    },
    price: 1500.0,
    availableFrom: new Date("2024-04-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 1,
    bathrooms: 1.0,
    amenities: ["wifi", "laundry", "parking"],
    contactMethod: TypesContactMethod.PHONE,
    images: ["https://example.com/image1.jpg"],
    parking: true,
    gender_preference: "any",
    post_time: "2024-03-20T10:00:00Z",
    post_url: "https://facebook.com/listing1",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://facebook.com/feed1",
  },
  {
    casava_id: "CAS002",
    source_id: "CL001",
    title: "Modern 2BR Apartment",
    description: "Spacious 2 bedroom apartment with great views",
    address: {
      street: "456 Market St",
      city: "San Francisco",
      state: "CA",
      postalCode: 94103,
      country: "USA",
    },
    price: 2500.0,
    availableFrom: new Date("2024-04-15"),
    availableTo: new Date("2024-12-31"),
    rooms: 2,
    bathrooms: 2.0,
    amenities: ["wifi", "gym", "pool"],
    contactMethod: TypesContactMethod.EMAIL,
    images: ["https://example.com/image2.jpg"],
    parking: true,
    gender_preference: "any",
    post_time: "2024-03-20T11:00:00Z",
    post_url: "https://craigslist.org/listing1",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://craigslist.org/feed1",
  },
  {
    casava_id: "CAS003",
    source_id: "FB002",
    title: "Looking for Roommate",
    description: "Seeking roommate for 3BR house",
    address: {
      street: "789 Valencia St",
      city: "San Francisco",
      state: "CA",
      postalCode: 94110,
      country: "USA",
    },
    price: 1200.0,
    availableFrom: new Date("2024-05-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 1,
    bathrooms: 1.0,
    amenities: ["wifi", "kitchen", "living room"],
    contactMethod: TypesContactMethod.WHATSAPP,
    images: ["https://example.com/image3.jpg"],
    parking: false,
    gender_preference: "any",
    post_time: "2024-03-20T12:00:00Z",
    post_url: "https://facebook.com/listing2",
    intent: TypesListingIntent.LOOKING,
    userId: dummyUsers[0].id,
    feed_link: "https://facebook.com/feed2",
  },
  {
    casava_id: "CAS004",
    source_id: "CL002",
    title: "Luxury 1BR Condo",
    description: "High-end condo with amazing amenities",
    address: {
      street: "101 Mission St",
      city: "San Francisco",
      state: "CA",
      postalCode: 94105,
      country: "USA",
    },
    price: 3000.0,
    availableFrom: new Date("2024-04-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 1,
    bathrooms: 1.5,
    amenities: ["wifi", "doorman", "rooftop"],
    contactMethod: TypesContactMethod.TEXT,
    images: ["https://example.com/image4.jpg"],
    parking: true,
    gender_preference: "any",
    post_time: "2024-03-20T13:00:00Z",
    post_url: "https://craigslist.org/listing2",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://craigslist.org/feed2",
  },
  {
    casava_id: "CAS005",
    source_id: "FB003",
    title: "Student Housing Available",
    description: "Perfect for students near university",
    address: {
      street: "202 University Ave",
      city: "San Francisco",
      state: "CA",
      postalCode: 94117,
      country: "USA",
    },
    price: 900.0,
    availableFrom: new Date("2024-04-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 1,
    bathrooms: 1.0,
    amenities: ["wifi", "study room", "bike storage"],
    contactMethod: TypesContactMethod.MESSENGER,
    images: ["https://example.com/image5.jpg"],
    parking: false,
    gender_preference: "any",
    post_time: "2024-03-20T14:00:00Z",
    post_url: "https://facebook.com/listing3",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://facebook.com/feed3",
  },
  {
    casava_id: "CAS006",
    source_id: "CL003",
    title: "Family Home for Rent",
    description: "Spacious family home with backyard",
    address: {
      street: "303 Sunset Blvd",
      city: "San Francisco",
      state: "CA",
      postalCode: 94122,
      country: "USA",
    },
    price: 4000.0,
    availableFrom: new Date("2024-04-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 3,
    bathrooms: 2.0,
    amenities: ["wifi", "yard", "garage"],
    contactMethod: TypesContactMethod.PHONE,
    images: ["https://example.com/image6.jpg"],
    parking: true,
    gender_preference: "any",
    post_time: "2024-03-20T15:00:00Z",
    post_url: "https://craigslist.org/listing3",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://craigslist.org/feed3",
  },
  {
    casava_id: "CAS007",
    source_id: "FB004",
    title: "Room Available in Shared House",
    description: "Friendly house with great roommates",
    address: {
      street: "404 Divisadero St",
      city: "San Francisco",
      state: "CA",
      postalCode: 94117,
      country: "USA",
    },
    price: 1100.0,
    availableFrom: new Date("2024-04-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 1,
    bathrooms: 1.0,
    amenities: ["wifi", "kitchen", "living room"],
    contactMethod: TypesContactMethod.EMAIL,
    images: ["https://example.com/image7.jpg"],
    parking: false,
    gender_preference: "any",
    post_time: "2024-03-20T16:00:00Z",
    post_url: "https://facebook.com/listing4",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://facebook.com/feed4",
  },
  {
    casava_id: "CAS008",
    source_id: "CL004",
    title: "Looking for Sublet",
    description: "Seeking short-term sublet for summer",
    address: {
      street: "505 Hayes St",
      city: "San Francisco",
      state: "CA",
      postalCode: 94102,
      country: "USA",
    },
    price: 1800.0,
    availableFrom: new Date("2024-06-01"),
    availableTo: new Date("2024-08-31"),
    rooms: 1,
    bathrooms: 1.0,
    amenities: ["wifi", "furnished"],
    contactMethod: TypesContactMethod.WHATSAPP,
    images: ["https://example.com/image8.jpg"],
    parking: false,
    gender_preference: "any",
    post_time: "2024-03-20T17:00:00Z",
    post_url: "https://craigslist.org/listing4",
    intent: TypesListingIntent.LOOKING,
    userId: dummyUsers[0].id,
    feed_link: "https://craigslist.org/feed4",
  },
  {
    casava_id: "CAS009",
    source_id: "FB005",
    title: "Luxury Studio with View",
    description: "Stunning views of the bay",
    address: {
      street: "606 Embarcadero",
      city: "San Francisco",
      state: "CA",
      postalCode: 94111,
      country: "USA",
    },
    price: 2200.0,
    availableFrom: new Date("2024-04-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 1,
    bathrooms: 1.0,
    amenities: ["wifi", "gym", "view"],
    contactMethod: TypesContactMethod.TEXT,
    images: ["https://example.com/image9.jpg"],
    parking: true,
    gender_preference: "any",
    post_time: "2024-03-20T18:00:00Z",
    post_url: "https://facebook.com/listing5",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://facebook.com/feed5",
  },
  {
    casava_id: "CAS010",
    source_id: "CL005",
    title: "Artist Loft Space",
    description: "Perfect for creative professionals",
    address: {
      street: "707 Howard St",
      city: "San Francisco",
      state: "CA",
      postalCode: 94103,
      country: "USA",
    },
    price: 2800.0,
    availableFrom: new Date("2024-04-01"),
    availableTo: new Date("2024-12-31"),
    rooms: 2,
    bathrooms: 1.5,
    amenities: ["wifi", "studio space", "high ceilings"],
    contactMethod: TypesContactMethod.MESSENGER,
    images: ["https://example.com/image10.jpg"],
    parking: false,
    gender_preference: "any",
    post_time: "2024-03-20T19:00:00Z",
    post_url: "https://craigslist.org/listing5",
    intent: TypesListingIntent.OFFERING,
    userId: dummyUsers[0].id,
    feed_link: "https://craigslist.org/feed5",
  },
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
          firstName: user.firstName,
          lastName: user.lastName,
        },
      });
      console.log(`Created user: ${user.email}`);
    }

    // Create RSS feeds
    console.log("Creating RSS feeds...");
    for (const feed of dummyRssFeeds) {
      await prisma.rssFeed.create({
        data: {
          feedId: feed.guid,
          craigslistUrl: feed.link,
          userId: dummyUsers[0].id, // Associate with first user for now
        },
      });
      console.log(`Created RSS feed: ${feed.title}`);
    }

    // Create listings
    console.log("Creating listings...");
    for (const listing of dummyListings) {
      const { address, ...listingData } = listing;

      await prisma.listing.create({
        data: {
          ...listingData,
          address_street: address.street,
          address_city: address.city,
          address_state: address.state,
          address_postalCode: address.postalCode,
          address_country: address.country,
          source: listing.post_url.includes("craigslist")
            ? ListingSource.craigslist
            : ListingSource.facebook,
          userId: null, // Set to null since we don't have user associations yet
        },
      });

      console.log(`Created listing: ${listing.title}`);
    }

    console.log("Database seeding completed successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seeding function
seedDatabase();
