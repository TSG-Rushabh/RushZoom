
import { Server } from "socket.io";

let connections = {};
let messages = {};
let timeOnline = {};
let userNames = {};

const connectToSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
            allowedHeaders: ["*"],
            credentials: true,
        },
    });

    io.on("connection", (socket) => {
        console.log("Something is Connected");

        socket.on("join-call", (path, username) => {
            console.log("join-call received from", socket.id, "path:", path, "username:", username);

            if (connections[path] === undefined) {
                connections[path] = [];
            }

            if (!connections[path].includes(socket.id)) {
                connections[path].push(socket.id);
            }

            socket.data.room = path;
            userNames[socket.id] = username || "";
            timeOnline[socket.id] = new Date();

            const clientsWithNames = connections[path].map((id) => ({ socketId: id, username: userNames[id] || "" }));

            for (let a = 0; a < connections[path].length; a++) {
                io.to(connections[path][a]).emit("user-joined", socket.id, clientsWithNames);
            }

            if (messages[path] !== undefined) {
                for (let a = 0; a < messages[path].length; ++a) {
                    io.to(socket.id).emit(
                        "chat-message",
                        messages[path][a]["data"],
                        messages[path][a]["sender"],
                        messages[path][a]["socket-id-sender"]
                    );
                }
            }
        });

        socket.on("signal", (toId, message) => {
            console.log("relay signal from", socket.id, "to", toId);
            io.to(toId).emit("signal", socket.id, message);
        });

        socket.on("chat-message", (data, sender) => {
            const room = socket.data.room;
            console.log("Chat received:", sender, data, "for room:", room);

            if (!room || !connections[room]) {
                return;
            }

            if (!messages[room]) {
                messages[room] = [];
            }

            messages[room].push({
                data,
                sender,
                "socket-id-sender": socket.id,
            });

            connections[room].forEach((id) => {
                console.log("Sending chat to:", id);
                io.to(id).emit("chat-message", data, sender, socket.id);
            });
        });

        socket.on("disconnect", () => {
            const currentRoom = socket.data.room;

            if (currentRoom && connections[currentRoom]) {
                const index = connections[currentRoom].indexOf(socket.id);
                if (index !== -1) {
                    connections[currentRoom].splice(index, 1);

                    for (let a = 0; a < connections[currentRoom].length; ++a) {
                        io.to(connections[currentRoom][a]).emit("user-left", socket.id);
                    }

                    if (connections[currentRoom].length === 0) {
                        delete connections[currentRoom];
                    }
                }
            }

            delete timeOnline[socket.id];
            delete userNames[socket.id];
        });
    });
};

export default connectToSocket;