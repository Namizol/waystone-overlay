import { Host } from "@/web/background/IPC";

/**
 * Sends one message or command to the game chat. Must only be called as
 * a direct result of user action, and once per action (required by GGG's ToS).
 */
export function sendToChat(text: string, send: boolean = true) {
  Host.sendEvent({
    name: "CLIENT->MAIN::user-action",
    payload: { action: "chat-command", text, send },
  });
}
