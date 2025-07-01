const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

export interface City {
  id: string;
  name: string;
  displayName: string;
  country: string;
  state?: string;
}

export class CitiesAPI {
  private static async makeRequest(
    endpoint: string,
    options: RequestInit = {}
  ) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
      credentials: "include", // Always include cookies for authentication
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.error || `HTTP ${response.status}: ${response.statusText}`
      );
    }

    return response.json();
  }

  static async getAvailableCities(): Promise<City[]> {
    const response = await this.makeRequest("/cities");
    return response.data;
  }

  static async getUserCities(): Promise<City[]> {
    const response = await this.makeRequest("/cities/me");
    return response.data;
  }
}
