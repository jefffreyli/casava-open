"use client"

import React from 'react';
import Hero from '@/components/landing/Hero';
import { Footer } from '@/components/layout/Footer';
import { HowItWorks } from '@/components/landing/HowItWorks';
import Features from '@/components/landing/Features';
import Testimonials from '@/components/landing/Testimonials';
import CTA from '@/components/landing/CTA';
import DemoVideo from '@/components/landing/DemoVideo';

export default function Home() {
  return (
    <div className="w-full bg-white">
      <Hero />
{/* 
      <div className="bg-white py-24">
        <HowItWorks />
      </div>
      <div className="bg-white py-24">
        <Features />
      </div>
      <div className="bg-white py-24">
        <DemoVideo />
      </div>
      <div className="bg-white py-24">
        <Testimonials />
      </div>
      <div className="bg-white py-24">
        <CTA />
      </div> */}
      {/* <Footer /> */}
    </div>
  );
};