"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { SparklesIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

export function ListYourSpacePromo() {
  return (
    <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 space-y-3 border border-orange-200">
      <div className="flex items-center gap-2">
        <SparklesIcon className="h-5 w-5 text-orange-600" />
        <h3 className="font-semibold text-gray-900">List Your Space</h3>
      </div>
      <p className="text-sm text-gray-700">
        Want to <span className="font-bold">10x your exposure</span> and{" "}
        <span className="font-bold">0.2x your rent</span>? List your space with us!
      </p>
      <Link href="/list-sublet">
        <Button className="w-full bg-orange-600 hover:bg-orange-700 text-white">
          Start Listing
        </Button>
      </Link>
    </div>
  );
}