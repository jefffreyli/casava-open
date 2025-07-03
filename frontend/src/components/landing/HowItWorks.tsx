import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

const steps = [
  {
    id: 1,
    title: "Describe your ideal home",
    description: "Tell our AI what you're looking for in natural language, just like you would to a friend.",
    image: "https://images.unsplash.com/photo-1516156008625-3a9d6067fab5?w=800&auto=format&fit=crop&q=80",
    imageAlt: "Conversation with AI",
    highlight: "Natural language search",
    cta: {
      text: "Try the assistant",
      href: "/assistant"
    }
  },
  {
    id: 2,
    title: "Comprehensive search",
    description: "Our AI scans listings across multiple platforms, filtering out scams and duplicates.",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=80",
    imageAlt: "Real-time search visualization",
    highlight: "Multiple platforms",
    cta: {
      text: "View sources",
      href: "/explore"
    }
  },
  {
    id: 3,
    title: "Smart matching",
    description: "Get personalized matches ranked by your preferences, with key features highlighted.",
    image: "https://images.unsplash.com/photo-1554774853-719586f82d77?w=800&auto=format&fit=crop&q=80",
    imageAlt: "Personalized recommendations",
    highlight: "Preference-based",
    cta: {
      text: "See examples",
      href: "/explore"
    }
  }
];

export function HowItWorks() {
  return (
    <section className="bg-white">
      <div className="max-w-7xlThITi mx-auto px-6">
        {/* Header */}
        <div className="flex items-end justify-between mb-12">
          <div className="max-w-xl">
            <h2 className="text-4xl font-semibold text-gray-900 mb-3">
              Finding your next home, <span className="text-[#0063E0]">ASAP</span>
            </h2>
            <p className="text-gray-600">
              We&apos;ve reimagined the rental search process to save you time and effort.
            </p>
          </div>
          <div className="hidden md:block h-[1px] flex-1 mx-12 bg-gradient-to-r from-gray-200 to-transparent" />
        </div>

        {/* Steps */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step) => (
            <div key={step.id} className="group relative">
              {/* Image with Overlay */}
              <div className="aspect-[3/2] relative mb-6 overflow-hidden rounded-lg">
                <Image
                  src={step.image}
                  alt={step.imageAlt}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <div className="flex items-center">
                    <span className="text-white font-semibold mr-3">{String(step.id).padStart(2, '0')}</span>
                    <div className="h-[1px] flex-1 bg-white/30" />
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="relative">
                <div className="mb-6">
                  <h3 className="text-2xl font-semibold text-gray-900 mb-2">
                    {step.title}
                  </h3>
                  <p className="text-gray-600 text-sm">
                    {step.description}
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="inline-block bg-primary-light px-3 py-1.5 rounded-full">
                    <p className="text-[#0063E0] text-sm font-semibold">
                      {step.highlight}
                    </p>
                  </div>
                  <Link href={step.cta.href}>
                    <Button 
                      className="bg-[#0063E0] text-white rounded-full font-semibold px-4 py-2 text-sm hover:bg-[#0086FB] transition-colors flex items-center gap-1"
                    >
                      {step.cta.text}
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
