import { useEffect } from "react";

// Store
import useLiveStore from "@/store/useLiveStore";

// Utils
import { getSocket } from "@/utils/socket";

let bound = false;

// Wires the socket into useLiveStore once per page load; later calls do nothing.
const bind = () => {
  if (bound) return;
  bound = true;

  const socket = getSocket();
  const s = useLiveStore.getState();
  const load = () => {
    s.setConnected(true);
    socket.emit("boot", undefined, s.boot);
  };

  if (socket.connected) load();
  socket.on("connect", load);
  socket.on("disconnect", () => s.setConnected(false));
  socket.on("accounts", s.setAccounts);
  socket.on("settings", s.setSettings);
  socket.on("rules", s.setRules);
  socket.on("tags", s.setTags);
  socket.on("stats", s.setStats);
  socket.on("sync", s.setSync);
  socket.on("message", s.putMessage);
};

const useLiveSync = () => {
  useEffect(bind, []);
};

export default useLiveSync;
