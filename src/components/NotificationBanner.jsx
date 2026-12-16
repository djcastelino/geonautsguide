import { useState, useEffect } from "react";
import { requestNotificationPermission } from "../firebase/config";

function NotificationBanner() {
  const [showBanner, setShowBanner] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("default"); // 'default', 'granted', 'denied'

  useEffect(() => {
    if (typeof Notification === "undefined") return;
    // Check if user has already made a decision
    const hasDecided = localStorage.getItem("notification_decision");
    const permission = Notification.permission;

    setNotificationStatus(permission);

    // Show banner only if user hasn't decided yet
    if (!hasDecided && permission === "default") {
      // Show banner after 1.5 seconds delay (less intrusive)
      const timer = setTimeout(() => {
        setShowBanner(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleEnableNotifications = async () => {
    setIsLoading(true);

    try {
      const token = await requestNotificationPermission();

      if (token) {
        setNotificationStatus("granted");
        localStorage.setItem("notification_decision", "granted");
        setShowBanner(false);

        // Show success message briefly
        setTimeout(() => {
          alert("🎉 You'll now receive daily landmark discoveries at 9 AM!");
        }, 500);
      } else {
        setNotificationStatus("denied");
        localStorage.setItem("notification_decision", "denied");
        setShowBanner(false);
      }
    } catch (error) {
      console.error("Error enabling notifications:", error);
      alert("❌ Could not enable notifications. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem("notification_decision", "dismissed");
  };

  // Don't show banner if permission already granted or denied
  if (!showBanner || notificationStatus !== "default") {
    return null;
  }

  return (
    <div className="gn-notif-shell">
      <div className="journal-reminder">
        <div className="journal-reminder-row">
          <div className="journal-reminder-icon" aria-hidden="true">🔔</div>

          <div className="journal-reminder-body">
            <h3>Daily Landmark Discoveries</h3>
            <p>
              Get notified at 9 AM with today&apos;s featured landmark &amp; fascinating
              facts!
            </p>

            <div className="journal-reminder-actions">
              <button
                onClick={handleEnableNotifications}
                disabled={isLoading}
                className="journal-reminder-enable"
              >
                {isLoading ? "Enabling..." : "✨ Enable"}
              </button>

              <button
                onClick={handleDismiss}
                disabled={isLoading}
                className="journal-reminder-later"
              >
                Later
              </button>
            </div>
          </div>

          <button
            onClick={handleDismiss}
            className="journal-reminder-close"
            aria-label="Close"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}

export default NotificationBanner;
