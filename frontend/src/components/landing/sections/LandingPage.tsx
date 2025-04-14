"use client"

import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { LinkedinLogo, Play, Pause, SpeakerHigh, SpeakerSlash, ArrowsOut } from '@phosphor-icons/react/dist/ssr';
import Image from 'next/image';

// Custom Video Player Component
const CustomVideoPlayer = ({ videoSrc }: { videoSrc: string }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const progressRef = useRef<HTMLDivElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        const video = videoRef.current;

        if (video) {
            // Set up event listeners
            const handleLoadedMetadata = () => {
                setDuration(video.duration);
            };

            const updateProgressHandler = () => {
                if (video) {
                    const progressValue = (video.currentTime / video.duration) * 100;
                    setProgress(progressValue);
                    setCurrentTime(video.currentTime);
                }
            };

            video.addEventListener('loadedmetadata', handleLoadedMetadata);
            video.addEventListener('timeupdate', updateProgressHandler);

            // Clean up event listeners
            return () => {
                video.removeEventListener('loadedmetadata', handleLoadedMetadata);
                video.removeEventListener('timeupdate', updateProgressHandler);
            };
        }
    }, []);

    const togglePlay = () => {
        const video = videoRef.current;
        if (video) {
            if (isPlaying) {
                video.pause();
            } else {
                video.play();
            }
            setIsPlaying(!isPlaying);
        }
    };

    const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
        const progressBar = progressRef.current;
        if (progressBar && videoRef.current) {
            const rect = progressBar.getBoundingClientRect();
            const pos = (e.clientX - rect.left) / rect.width;
            videoRef.current.currentTime = pos * videoRef.current.duration;
        }
    };

    const toggleMute = () => {
        const video = videoRef.current;
        if (video) {
            video.muted = !video.muted;
            setIsMuted(!isMuted);
        }
    };

    const toggleFullscreen = () => {
        const videoContainer = videoRef.current?.parentElement;

        if (videoContainer) {
            if (!document.fullscreenElement) {
                videoContainer.requestFullscreen().catch(err => {
                    console.error(`Error attempting to enable fullscreen: ${err.message}`);
                });
                setIsFullscreen(true);
            } else {
                document.exitFullscreen();
                setIsFullscreen(false);
            }
        }
    };

    const formatTime = (timeInSeconds: number) => {
        const minutes = Math.floor(timeInSeconds / 60);
        const seconds = Math.floor(timeInSeconds % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    return (
        <div className="relative w-full h-full bg-black">
            <video
                ref={videoRef}
                src={videoSrc}
                className="w-full h-full object-contain"
                onClick={togglePlay}
                playsInline
            />

            {/* Play/Pause overlay button (center of video) */}
            {!isPlaying && (
                <div
                    className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-black/50 rounded-full p-4 cursor-pointer"
                    onClick={togglePlay}
                >
                    <Play size={30} weight="fill" className="text-white" />
                </div>
            )}

            {/* Controls bar */}
            <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white p-2 flex flex-col opacity-0 hover:opacity-100 transition-opacity">
                {/* Progress bar */}
                <div
                    ref={progressRef}
                    className="w-full h-1 bg-gray-600 mb-2 cursor-pointer relative"
                    onClick={handleProgressClick}
                >
                    <div
                        className="absolute top-0 left-0 h-full bg-primary"
                        style={{ width: `${progress}%` }}
                    />
                </div>

                {/* Controls */}
                <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-4">
                        <button onClick={togglePlay} className="p-1 hover:bg-gray-700 rounded">
                            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                        </button>

                        <button onClick={toggleMute} className="p-1 hover:bg-gray-700 rounded">
                            {isMuted ? <SpeakerSlash size={20} /> : <SpeakerHigh size={20} />}
                        </button>

                        <span className="text-xs">
                            {formatTime(currentTime)} / {formatTime(duration)}
                        </span>
                    </div>

                    <button onClick={toggleFullscreen} className="p-1 hover:bg-gray-700 rounded">
                        <ArrowsOut size={20} />
                    </button>
                </div>
            </div>
        </div>
    );
};

const LandingPage = () => {
    const [email, setEmail] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const handleSubmit = async (e: { preventDefault: () => void; }) => {
        e.preventDefault();
        setIsSubmitting(true);

        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1000));

        setIsSuccess(true);
        setIsSubmitting(false);
    };

    // Updated trusted organizations with different categories
    const trustedOrganizations = {
        companies: [
            { name: "Meta", logoPath: "/logos/companies/meta.svg" },
            { name: "Amazon", logoPath: "/logos/companies/amazon.svg" },
            { name: "Palantir", logoPath: "/logos/companies/palantir.svg" },
            { name: "Roblox", logoPath: "/logos/companies/roblox.svg" }
        ],
        schools: [
            { name: "UC Berkeley", logoPath: "/logos/colleges/berkeley.svg" },
            { name: "Carnegie Mellon University", logoPath: "/logos/colleges/cmu.svg" },
            { name: "Massachusetts Institute of Technology", logoPath: "/logos/colleges/mit.svg" },
            { name: "Rutgers University", logoPath: "/logos/colleges/rutgers.svg" }
        ],
        medicalFacilities: [
            { name: "Mayo Clinic", badge: "MC" },
            { name: "Cleveland Clinic", badge: "CC" },
            { name: "Johns Hopkins Hospital", badge: "JHH" },
            { name: "Massachusetts General Hospital", badge: "MGH" },
            { name: "NYU Langone Health", badge: "NYU" }
        ]
    };

    return (
        <div className="min-h-screen w-full flex flex-col bg-primary/5 overflow-hidden">
            <div className="flex-grow flex items-center justify-center">
                <div className="w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 px-4 py-6">
                    {/* Left side - Form (narrower) */}
                    <div className="lg:col-span-5 flex flex-col justify-center">
                        <div className="flex justify-start mb-4">
                            <img
                                src="/casava.svg"
                                alt="Casava"
                                className="h-4"
                                onError={(e) => {
                                    const img = e.target as HTMLImageElement;
                                    img.onerror = null;
                                    img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIwIiBoZWlnaHQ9IjQwIiB2aWV3Qm94PSIwIDAgMTIwIDQwIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGQ9Ik0yMCAxMEMyMCAxMCAzMCAyMCAyMCAzMEMxMCA0MCAwIDMwIDAgMzBDMCAzMCAxMCAyMCAyMCAxMFoiIGZpbGw9IiNkZDRkMDAiLz48dGV4dCB4PSIzMCIgeT0iMjgiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIyNCIgZm9udC13ZWlnaHQ9ImJvbGQiIGZpbGw9IiNkZDRkMDAiPkNhc2F2YTwvdGV4dD48L3N2Zz4=';
                                }}
                            />
                        </div>
                        <div className="mb-6">
                            <h1 className="text-3xl lg:text-4xl font-bold mb-3 text-gray-800">
                                Finding sublets shouldn't be harder than 4 hour super-day.
                            </h1>
                            <p className="text-base text-gray-600">
                                The search engine for sublets. Find your temporary home in one tab, not twenty.
                            </p>
                        </div>

                        {!isSuccess ? (
                            <form onSubmit={handleSubmit} className="w-full">
                                <div className="bg-primary rounded-xl p-3 flex flex-col md:flex-row gap-3">
                                    <div className="flex-grow">
                                        <label htmlFor="email" className="block text-white text-xs uppercase font-medium mb-1">Email address</label>
                                        <input
                                            type="email"
                                            id="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="dare@gmail.com"
                                            className="w-full p-2.5 bg-white rounded-lg focus:outline-none"
                                            required
                                        />
                                    </div>

                                    <motion.button
                                        type="submit"
                                        className="bg-white text-primary font-bold py-2.5 px-4 rounded-lg uppercase whitespace-nowrap self-end"
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        disabled={isSubmitting}
                                    >
                                        {isSubmitting ? "Processing..." : "Get Early Access"}
                                    </motion.button>
                                </div>
                            </form>
                        ) : (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="p-4 bg-green-50 rounded-xl border border-green-100"
                            >
                                <h3 className="text-lg font-semibold text-green-700 mb-2">
                                    Thanks for joining!
                                </h3>
                                <p className="text-green-600">
                                    We'll let you know when we're ready. Keep an eye on your inbox!
                                </p>
                            </motion.div>
                        )}

                        {/* Trusted by organizations section */}
                        <div className="mt-8">
                            <div className="space-y-4">
                                {/* Companies */}
                                <div>
                                    <p className="text-xs text-gray-400 mb-2">Trusted by interns</p>
                                    <div className="flex flex-wrap">
                                        {trustedOrganizations.companies.map((company, index) => (
                                            <div key={index} className="h-8 w-16 flex items-center justify-center">
                                                <img
                                                    src={company.logoPath}
                                                    alt={company.name}
                                                    className="h-full object-contain"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Schools */}
                                <div>
                                    <p className="text-xs text-gray-400 mb-2">and students at</p>
                                    <div className="flex flex-wrap">
                                        {trustedOrganizations.schools.map((school, index) => (
                                            <div key={index} className="h-8 w-16 flex items-center justify-center">
                                                <img
                                                    src={school.logoPath}
                                                    alt={school.name}
                                                    className="h-full object-contain"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right side - Video (larger) */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2 }}
                        className="lg:col-span-7 flex items-center justify-center"
                    >
                        <div className="relative w-full aspect-video overflow-hidden rounded-xl shadow-lg">
                            {/* Custom video player */}
                            <CustomVideoPlayer videoSrc="/demo.mp4" />
                        </div>
                    </motion.div>
                </div>
            </div>

            {/* Footer with copyright and LinkedIn */}
            <div className="w-full py-3 px-4">
                <div className="max-w-7xl mx-auto text-gray-500 flex justify-between items-center">
                    <span>© 2025 Casava, all rights reserved</span>
                    <a href="https://www.linkedin.com/feed/update/urn:li:activity:7312563394744647680/" className="text-primary flex hover:underline justify-center items-center gap-2" target="_blank" rel="noopener noreferrer">
                        More about us <LinkedinLogo size={30} />
                    </a>
                </div>
            </div>
        </div>
    );
};

export default LandingPage;