"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { WaitlistForm } from "./WaitlistForm";
import { motion } from "framer-motion";

export function WaitlistModal() {
  const [isOpen, setIsOpen] = useState(false);

  const handleSuccess = () => {
    // Keep the modal open for a moment to show the success message
    setTimeout(() => {
      setIsOpen(false);
    }, 3000);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          className="bg-primary hover:bg-primary-dark text-white px-8 py-6 text-lg font-bold relative overflow-hidden group"
        >
          <span className="relative z-10">Join Waitlist</span>
          <span className="absolute inset-0 w-full h-full bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
          <motion.span 
            className="absolute -inset-full h-full w-1/4 z-5 block transform -skew-x-12 bg-white/20" 
            animate={{ left: ['0%', '200%'] }}
            transition={{ 
              repeat: Infinity, 
              repeatType: "mirror", 
              duration: 2,
              ease: "easeInOut",
            }}
          />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-white p-0 overflow-hidden">
        <div className="bg-primary/5 h-1.5"></div>
        <div className="p-6">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-center mb-4 text-primary">
              Join The Waitlist
            </DialogTitle>
            <p className="text-center text-gray-600 mb-6">
              Be the first to know when Casava launches. Get early access to our sublet hunting platform.
            </p>
          </DialogHeader>
          <WaitlistForm onSuccess={handleSuccess} />
        </div>
      </DialogContent>
    </Dialog>
  );
}