"use client";

import { Switch } from "@/components/ui/switch";
import { BellIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";

export default function NotificationSettings() {
  const toggleEmailNotifications = (status: boolean) => {
    if (status) {
      toast.info("Email notifications enabled");
    } else {
      toast.info("Email notifications disabled");
    }
  };

  const togglePriceAlerts = (status: boolean) => {
    if (status) {
      toast.info("Price alerts enabled");
    } else {
      toast.info("Price alerts disabled");
    }
  };

  const toggleNewListingsNotifications = (status: boolean) => {
    if (status) {
      toast.info("New listings notifications enabled");
    } else {
      toast.info("New listings notifications disabled");
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200">
      <div className="flex items-center mb-6">
        <BellIcon className="h-5 w-5 text-gray-500 mr-2" />
        <h2 className="text-xl font-semibold">Manage Notifications</h2>
      </div>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-sm font-medium text-gray-700">
              Email Notifications
            </label>
            <p className="text-sm text-gray-500">
              Receive updates about your saved listings
            </p>
          </div>
          <Switch onCheckedChange={toggleEmailNotifications} />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <label className="text-sm font-medium text-gray-700">
              Price Alerts
            </label>
            <p className="text-sm text-gray-500">
              Get notified when prices change
            </p>
          </div>
          <Switch onCheckedChange={togglePriceAlerts} />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <label className="text-sm font-medium text-gray-700">
              New Listings
            </label>
            <p className="text-sm text-gray-500">
              Be the first to know about new listings
            </p>
          </div>
          <Switch onCheckedChange={toggleNewListingsNotifications} />
        </div>
      </div>
    </div>
  );
}
