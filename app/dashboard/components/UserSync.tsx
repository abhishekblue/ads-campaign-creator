"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";

export default function UserSync() {
  const { isSignedIn, userId } = useAuth();

  console.log("UserSync component mounted");

  useEffect(() => {
    console.log("useEffect triggered, isSignedIn:", isSignedIn, "userId:", userId);
    if (isSignedIn && userId) {
      console.log("User detected as authenticated, userId:", userId);
      const syncUser = async () => {
        console.log("About to call fetch to /api/auth/sync-user");
        try {
          const response = await fetch("/api/auth/sync-user", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ clerk_id: userId }), // clerk_id is automatically available in the API route from auth()
          });

          console.log("Received response from /api/auth/sync-user:", response.status, response.statusText);
          if (!response.ok) {
            console.error("Failed to sync user:", response.statusText);
          } else {
            const data = await response.json();
            console.log("User synced successfully:", data);
          }
        } catch (error) {
          console.error("Error syncing user:", error);
        }
      };
      syncUser();
    }
  }, [isSignedIn, userId]);

  return null; // This component doesn't render anything
}
