// The live order board is shared by every app (kitchen, counter, runners, pickup TV, customers, admin).
// It lives in @foodhub/api; this file keeps the staff screens' imports short.
export { readBoard, writeBoard, resetBoard, useBoard, setStatus, isDesk, isDone, addSold, nextStatus, stampFor } from '@foodhub/api';
