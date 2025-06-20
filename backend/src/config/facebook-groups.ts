// City to Facebook Group URL mapping
export const CITY_FACEBOOK_GROUPS: Record<string, string> = {
  // Seattle
  seattle: 'https://www.facebook.com/groups/577160885692636',
  
  // New York City
  nyc: 'https://www.facebook.com/groups/nycsublets/',
  'new york': 'https://www.facebook.com/groups/nycsublets/',
  newyork: 'https://www.facebook.com/groups/nycsublets/',
  
  // San Francisco (using the numeric ID you provided - might be SF or another city)
  sf: 'https://www.facebook.com/groups/6758853177/',
  'san francisco': 'https://www.facebook.com/groups/6758853177/',
  sanfrancisco: 'https://www.facebook.com/groups/6758853177/',
  
  // Add more cities as needed
};

/**
 * Get Facebook group URL for a given city
 * @param city City name or identifier
 * @returns Facebook group URL if found, null otherwise
 */
export function getFacebookGroupForCity(city: string): string | null {
  if (!city) return null;
  
  // Normalize city name (lowercase, remove spaces)
  const normalizedCity = city.toLowerCase().trim().replace(/\s+/g, '');
  
  // Check exact match first
  if (CITY_FACEBOOK_GROUPS[normalizedCity]) {
    return CITY_FACEBOOK_GROUPS[normalizedCity];
  }
  
  // Check with spaces
  const cityWithSpaces = city.toLowerCase().trim();
  if (CITY_FACEBOOK_GROUPS[cityWithSpaces]) {
    return CITY_FACEBOOK_GROUPS[cityWithSpaces];
  }
  
  // Check if city contains any of our keys
  for (const [key, url] of Object.entries(CITY_FACEBOOK_GROUPS)) {
    if (cityWithSpaces.includes(key) || key.includes(cityWithSpaces)) {
      return url;
    }
  }
  
  return null;
}

/**
 * Get all configured Facebook groups
 * @returns Array of {city, url} objects
 */
export function getAllFacebookGroups(): Array<{city: string, url: string}> {
  const groups: Array<{city: string, url: string}> = [];
  const seenUrls = new Set<string>();
  
  for (const [city, url] of Object.entries(CITY_FACEBOOK_GROUPS)) {
    if (!seenUrls.has(url)) {
      groups.push({ city, url });
      seenUrls.add(url);
    }
  }
  
  return groups;
}