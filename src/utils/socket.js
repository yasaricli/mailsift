import { io } from "socket.io-client";

let socket;

// one socket.io connection, opened on first use
export const getSocket = () => {
  socket ||= io();
  return socket;
};

// emit with an acknowledgement, as a promise
export const ask = (event, data) => new Promise((resolve) => getSocket().emit(event, data, resolve));
