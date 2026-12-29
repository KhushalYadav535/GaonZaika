/**
 * Real-Time Socket.IO Client Service
 *
 * Connects securely to the Gaon Zaika backend using the active JWT token
 * and provides room helpers for live order tracking, vendor order alerts,
 * and delivery partner dispatches.
 */
import { io } from 'socket.io-client';
import CONFIG from '../config/constants';
import { getActiveAuthToken } from './secureStorage';

const SOCKET_URL = CONFIG.API_BASE_URL.replace(/\/api\/?$/, '');

let socket = null;
let currentToken = null;

export async function connectSocket() {
  const { token } = await getActiveAuthToken();
  if (!token) return null;

  if (socket && socket.connected && currentToken === token) {
    return socket;
  }

  if (socket && currentToken !== token) {
    socket.disconnect();
    socket = null;
  }

  currentToken = token;
  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1500,
    timeout: 10000,
  });

  if (__DEV__) {
    socket.on('connect', () => console.log('🔌 Socket connected:', socket.id));
    socket.on('disconnect', (reason) => console.log('🔌 Socket disconnected:', reason));
    socket.on('connect_error', (err) => console.log('🔌 Socket error:', err.message));
  }

  return socket;
}

export function getSocket() {
  return socket;
}

export async function joinOrderRoom(orderId) {
  if (!orderId) return;
  const s = await connectSocket();
  if (s) s.emit('join_order', String(orderId));
}

export function leaveOrderRoom(orderId) {
  if (socket && orderId) {
    socket.emit('leave_order', String(orderId));
  }
}

export async function joinVendorRoom(vendorId) {
  if (!vendorId) return;
  const s = await connectSocket();
  if (s) s.emit('join_vendor', String(vendorId));
}

export async function joinDeliveryRoom() {
  const s = await connectSocket();
  if (s) s.emit('join_delivery');
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentToken = null;
  }
}

export default {
  connectSocket,
  getSocket,
  joinOrderRoom,
  leaveOrderRoom,
  joinVendorRoom,
  joinDeliveryRoom,
  disconnectSocket,
};
