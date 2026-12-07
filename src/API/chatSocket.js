
import { io } from "socket.io-client";

// ======================================================
// SOCKET.IO CONFIGURATION
// ======================================================

const SOCKET_URL = "https://tongaatnewwebapp-production.up.railway.app";

export const chatSocket = io(SOCKET_URL, {
  autoConnect: false,
  withCredentials: true,

  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,

  timeout: 20000,
});

// ======================================================
// CONNECT SOCKET USING JWT ACCESS TOKEN
// ======================================================

export const connectChatSocket = (token) => {
  if (!token) {
    console.warn(
      "Socket connection failed: Access token missing"
    );
    return;
  }

  // Avoid unnecessary reconnects.
  if (
    chatSocket.connected &&
    chatSocket.auth?.token === token
  ) {
    return;
  }

  // Update JWT authentication.
  chatSocket.auth = { token };

  // Stop an existing connection attempt or connection
  // if the authentication token has changed.
  if (chatSocket.active) {
    chatSocket.disconnect();
  }

  // Establish connection using the updated JWT.
  chatSocket.connect();
};

// ======================================================
// DISCONNECT SOCKET
// ======================================================

export const disconnectChatSocket = () => {
  if (chatSocket.active) {
    chatSocket.disconnect();
  }

  chatSocket.auth = {};
};

// ======================================================
// SOCKET CONNECTION EVENTS
// ======================================================

chatSocket.on("connect", () => {
  console.log(
    "Socket.IO connected successfully:",
    chatSocket.id
  );
});

chatSocket.on("connect_error", (error) => {
  console.error(
    "Socket.IO connection error:",
    error.message
  );
});

chatSocket.on("disconnect", (reason) => {
  console.warn(
    "Socket.IO disconnected:",
    reason
  );
});

// ======================================================
// RECONNECTION EVENTS
// ======================================================

chatSocket.io.on("reconnect_attempt", (attempt) => {
  console.log(
    "Socket.IO reconnection attempt:",
    attempt
  );
});

chatSocket.io.on("reconnect", (attempt) => {
  console.log(
    "Socket.IO reconnected after attempts:",
    attempt
  );
});

chatSocket.io.on("reconnect_error", (error) => {
  console.error(
    "Socket.IO reconnection error:",
    error.message
  );
});
