import { User } from "../models/user.js";
import { fetchAndAnalyzeMessages } from "./gmailService.js";

let running = false;
let syncInProgress = false;

export async function startGmailAutoSync() {
  if (running) return;

  running = true;
  console.log("AI Gmail Auto Sync Started");

  setInterval(async () => {
    if (syncInProgress) return;

    syncInProgress = true;

    try {
      const users = await User.find({
        supportAccountId: { $exists: true, $ne: null },
        googleId: { $exists: true, $ne: null },
        accessToken: { $exists: true, $ne: "" },
        refreshToken: { $exists: true, $ne: "" },
      }).sort({ updatedAt: -1 });

      for (const user of users) {
        try {
          console.log("Checking Gmail:", user.email);
          await fetchAndAnalyzeMessages(user._id);
        } catch (error) {
          console.error(
            `Gmail sync failed for ${user.email}:`,
            error.message,
          );
        }
      }
    } catch (error) {
      console.error("Auto sync error:", error.message);
    } finally {
      syncInProgress = false;
    }
  }, 60 * 1000);
}
