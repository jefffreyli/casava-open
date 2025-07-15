"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  SparklesIcon,
  ChatBubbleLeftIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/NeonAuthContext";
import { CitiesAPI, City } from "@/lib/cities-api-client";
import { usePinnedListings } from "@/hooks/usePinnedListings";
import { AssistantAPI } from "@/lib/assistant-api-client";

type Whisper = {
  id: string;
  username: string;
  content: string;
  timestamp: Date;
};

const MOCK_WHISPERS: Whisper[] = [
  {
    id: '1',
    username: 'sarah_2024',
    content: "Looking for someone to stay at my cozy 1BR in Capitol Hill for cheap! Very negotiable price, just need someone reliable 😊",
    timestamp: new Date('2024-01-15T10:30:00'),
  },
  {
    id: '2',
    username: 'mike_traveler',
    content: "Need a place in Seattle for 2-3 months while I'm doing a coding bootcamp. Clean, quiet, no parties. Can pay upfront!",
    timestamp: new Date('2024-01-15T09:15:00'),
  },
  {
    id: '3',
    username: 'jenny_nurse',
    content: "Nurse working night shifts, looking for a quiet apartment or room. Prefer somewhere with good blackout curtains 🌙",
    timestamp: new Date('2024-01-15T08:45:00'),
  },
  {
    id: '4',
    username: 'alex_student',
    content: "Graduate student at UW, need affordable housing near campus or on bus line. Budget is tight but I'm super clean and responsible!",
    timestamp: new Date('2024-01-15T07:20:00'),
  },
];

export default function AssistantPreferences() {
  const router = useRouter();
  const { user, status } = useAuth();
  const { replaceAllPinnedListings } = usePinnedListings();
  
  const [preferences, setPreferences] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [whispers, setWhispers] = useState<Whisper[]>(MOCK_WHISPERS);
  const [newWhisper, setNewWhisper] = useState('');
  const [userCities, setUserCities] = useState<City[]>([]);
  
  const whispersEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of whispers
  useEffect(() => {
    whispersEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [whispers]);

  // Auth and cities check
  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated" || !user) {
      router.push("/signin");
      return;
    }

    const fetchUserCities = async () => {
      try {
        const cities = await CitiesAPI.getUserCities();
        setUserCities(cities);
      } catch (error) {
        console.error("Failed to fetch user cities:", error);
      }
    };

    fetchUserCities();
  }, [status, router, user]);

  const handleSendWhisper = () => {
    if (!newWhisper.trim()) return;

    const whisper: Whisper = {
      id: Date.now().toString(),
      username: 'anonymous',
      content: newWhisper.trim(),
      timestamp: new Date(),
    };

    setWhispers(prev => [whisper, ...prev]);
    setNewWhisper('');
  };

  const handleFindMatches = async () => {
    try {
      setIsLoading(true);
      
      const preferencesData = {
        budget: { min: 0, max: 50000 },
        bedrooms: 1,
        bathrooms: 1,
        lifestyle: [preferences],
        priorities: ['price', 'location', 'amenities', 'vibe'],
        city: userCities[0]?.displayName || "Seattle, WA, USA",
        moveInDate: new Date().toISOString().split("T")[0],
        duration: "flexible",
      };

      localStorage.setItem("assistantPreferences", JSON.stringify(preferencesData));

      if (user) {
        try {
          const results = await AssistantAPI.getPersonalizedResults(preferencesData);
          if (results.topListings && results.topListings.length > 0) {
            const top3Ids = results.topListings.slice(0, 3).map((listing) => listing.id);
            await replaceAllPinnedListings(top3Ids);
          }
        } catch (error) {
          console.error("Failed to auto-pin top 3 listings:", error);
        }
      }

      router.push("/assistant/results");
    } catch (error) {
      console.error("Error in handleFindMatches:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleWhisperKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendWhisper();
    }
  };

  const charCount = preferences.length;

  return (
    <div className="min-h-screen bg-gray-100 p-6 lg:p-10 pb-24">
      <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Side - Requirements */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-semibold text-gray-900">Your Requirements</h2>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <div className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-medium">
                  Diana AI
                </div>
                {userCities.length > 0 && (
                  <div className="flex items-center gap-1 text-sm text-gray-600">
                    <MapPinIcon className="h-4 w-4" />
                    <span>{userCities[0].displayName}</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <textarea
                  value={preferences}
                  onChange={(e) => setPreferences(e.target.value)}
                  placeholder="e.g., 1BR under $2000, pet-friendly, near transit, quiet for night shifts..."
                  className="w-full h-24 lg:h-28 resize-none border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm placeholder:text-gray-400"
                />
                <div className="text-xs text-gray-400 text-right mt-1">{charCount}/500</div>
              </div>

              <Button
                onClick={handleFindMatches}
                disabled={isLoading || !preferences.trim()}
                className="w-full flex items-center justify-center gap-2 h-12"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Searching...
                  </>
                ) : (
                  <>
                    <SparklesIcon className="h-4 w-4" />
                    Find Matches
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Right Side - Whispers */}
          <div className="bg-white rounded-2xl border border-gray-200 flex flex-col max-h-[32rem] overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                <ChatBubbleLeftIcon className="h-4 w-4 text-gray-600" />
                Community Whispers
              </h2>
              <p className="text-gray-500 text-sm">Housing tips & requests</p>
            </div>

            {/* Whispers Feed */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 max-h-60">
              {whispers.map((whisper) => (
                <div
                  key={whisper.id}
                  className="bg-gray-50 rounded-xl border border-gray-100 p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-gray-400">
                      {whisper.timestamp.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{whisper.content}</p>
                </div>
              ))}
              <div ref={whispersEndRef} />
            </div>

            {/* Post Whisper */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
              <div className="flex gap-2">
                <textarea
                  value={newWhisper}
                  onChange={(e) => setNewWhisper(e.target.value)}
                  onKeyPress={handleWhisperKeyPress}
                  placeholder="Share a housing tip..."
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                  rows={1}
                />
                <Button
                  onClick={handleSendWhisper}
                  disabled={!newWhisper.trim()}
                  size="sm"
                  className="h-12 text-sm px-5"
                >
                  Post
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
