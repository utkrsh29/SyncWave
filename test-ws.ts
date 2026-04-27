const ws = new WebSocket("ws://localhost:3000/ws?roomId=test&username=test&clientId=test");
ws.onopen = () => {
  console.log("Connected");
  ws.send(JSON.stringify({
    type: "NTP_REQUEST",
    t0: Date.now(),
    probeGroupId: 1,
    probeGroupIndex: 0
  }));
};
ws.onmessage = (msg) => {
  console.log("Received:", msg.data);
  process.exit(0);
};
ws.onerror = (e) => {
  console.error("Error:", e);
  process.exit(1);
};
ws.onclose = () => {
  console.log("Closed");
  process.exit(1);
};
setTimeout(() => {
  console.log("Timeout");
  process.exit(1);
}, 2000);
