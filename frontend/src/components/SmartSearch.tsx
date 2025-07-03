import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  ArrowPathIcon,
  SparklesIcon,
  ChartBarIcon,
} from "@heroicons/react/24/outline";
import { useRanking, UserPreferences, RankedListing } from "@/hooks/useRanking";
import { Badge } from "@/components/ui/badge";

const SmartSearch: React.FC = () => {
  const { getRecommendations, rankListings, isLoading, error } = useRanking();
  const [preferences, setPreferences] = useState({
    location: "",
    maxPrice: "",
    minRooms: "",
    moveInDate: "",
  });
  const [recommendations, setRecommendations] = useState<RankedListing[]>([]);
  const [message, setMessage] = useState<string>("");

  const handleQuickSearch = async () => {
    const numericPreferences = {
      location: preferences.location || undefined,
      maxPrice: preferences.maxPrice
        ? parseInt(preferences.maxPrice)
        : undefined,
      minRooms: preferences.minRooms
        ? parseInt(preferences.minRooms)
        : undefined,
      moveInDate: preferences.moveInDate || undefined,
    };

    const result = await getRecommendations(numericPreferences, 5);
    if (result) {
      setRecommendations(result.recommendations);
      setMessage(result.message);
    }
  };

  const handleAdvancedRanking = async () => {
    const advancedPreferences: UserPreferences = {
      location: preferences.location || undefined,
      maxPrice: preferences.maxPrice
        ? parseInt(preferences.maxPrice)
        : undefined,
      minRooms: preferences.minRooms
        ? parseInt(preferences.minRooms)
        : undefined,
      moveInDate: preferences.moveInDate || undefined,
      priorities: ["price", "location", "size"],
      dealBreakerThreshold: 7,
      lifestylePreferences: {
        quietEnvironment: true,
        petFriendly: false,
      },
    };

    const result = await rankListings(advancedPreferences, undefined, 10);
    if (result) {
      setRecommendations(result.rankings);
      setMessage(`Found ${result.rankings.length} personalized matches`);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setPreferences((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return "bg-green-100 text-green-800 border-green-200";
    if (score >= 6)
      return "bg-secondary-light text-secondary-dark border-secondary-light";
    return "bg-red-100 text-red-800 border-red-200";
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SparklesIcon className="h-5 w-5 text-purple-600" />
            AI-Powered Smart Search
          </CardTitle>
          <CardDescription>
            Get personalized listing recommendations powered by advanced AI
            ranking
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                placeholder="e.g., Seattle, Capitol Hill"
                value={preferences.location}
                onChange={(e) => handleInputChange("location", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxPrice">Max Price ($)</Label>
              <Input
                id="maxPrice"
                type="number"
                placeholder="e.g., 1800"
                value={preferences.maxPrice}
                onChange={(e) => handleInputChange("maxPrice", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="minRooms">Min Bedrooms</Label>
              <Input
                id="minRooms"
                type="number"
                placeholder="e.g., 2"
                value={preferences.minRooms}
                onChange={(e) => handleInputChange("minRooms", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="moveInDate">Move-in Date</Label>
              <Input
                id="moveInDate"
                type="date"
                value={preferences.moveInDate}
                onChange={(e) =>
                  handleInputChange("moveInDate", e.target.value)
                }
              />
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={handleQuickSearch}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              {isLoading ? (
                <ArrowPathIcon className="h-4 w-4 animate-spin" />
              ) : (
                <ChartBarIcon className="h-4 w-4" />
              )}
              Quick Recommendations
            </Button>
            <Button
              onClick={handleAdvancedRanking}
              disabled={isLoading}
              variant="outline"
              className="flex items-center gap-2"
            >
              {isLoading ? (
                <ArrowPathIcon className="h-4 w-4 animate-spin" />
              ) : (
                <SparklesIcon className="h-4 w-4" />
              )}
              Advanced AI Ranking
            </Button>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {message && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Results</CardTitle>
            <CardDescription>{message}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {recommendations.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">AI-Ranked Listings</h3>
          {recommendations.map((listing, index) => (
            <Card
              key={listing.casavaId}
              className="border-l-4 border-l-purple-500"
            >
              <CardContent className="pt-6">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="text-sm font-mono">
                      #{index + 1}
                    </Badge>
                    <Badge className={`${getScoreColor(listing.score)} border`}>
                      {listing.score.toFixed(1)}/10
                    </Badge>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    ID: {listing.casavaId.slice(-8)}
                  </Badge>
                </div>

                <div className="space-y-3">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-1">
                      AI Analysis
                    </h4>
                    <p className="text-sm text-gray-600">{listing.reasoning}</p>
                  </div>

                  {listing.highlights && listing.highlights.length > 0 && (
                    <div>
                      <h4 className="font-medium text-green-700 mb-2">
                        Highlights
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {listing.highlights.map((highlight, idx) => (
                          <Badge
                            key={idx}
                            variant="outline"
                            className="text-xs bg-green-50 text-green-700 border-green-200"
                          >
                            {highlight}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {listing.dealBreakers && listing.dealBreakers.length > 0 && (
                    <div>
                      <h4 className="font-medium text-red-700 mb-2">
                        Potential Concerns
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {listing.dealBreakers.map((concern, idx) => (
                          <Badge
                            key={idx}
                            variant="outline"
                            className="text-xs bg-red-50 text-red-700 border-red-200"
                          >
                            {concern}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default SmartSearch;
