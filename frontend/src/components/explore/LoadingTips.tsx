"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

const LOADING_TIPS = [
  "Grinding my gears...",
  "Finding the optimal locations...",
  "Scouring the listings...",
  "Analyzing the best deals...",
  "Almost there...",
];

const TIP_DURATION = 3000; // 3 seconds per tip

export function LoadingTips() {
  const [currentTipIndex, setCurrentTipIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTipIndex((prev) => (prev + 1) % LOADING_TIPS.length);
    }, TIP_DURATION);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center space-y-4">
      <ArrowPathIcon className="h-8 w-8 animate-spin text-orange-500" />
      <AnimatePresence mode="wait">
        <motion.p
          key={currentTipIndex}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="text-lg text-gray-600 text-center"
        >
          {LOADING_TIPS[currentTipIndex]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
