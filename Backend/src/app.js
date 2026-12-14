  import express from "express";
  import { createServer } from "node:http";
  import mongoose from "mongoose";
  import cors from "cors";
  import connectToSocket from "./controllers/socketManager.js";
  import userRoute from "./routes/userRoute.js";

  // const mongoose = require('mongoose');
  const app = express();
  const server = createServer(app);
  const io = connectToSocket(server);

  main().catch(err => console.log(err));

  async function main() {
    await mongoose.connect('mongodb://127.0.0.1:27017/RushZoom')};


  app.set("port", process.env.PORT || 8000);
  app.use(cors());
  app.use(express.json({limit:"40kb"}));
  app.use(express.urlencoded({limit:"40kb",extended:true}));
  app.use("/api/v1/users",userRoute);
  
  app.get("/test", (req, res) => {
    res.send("App is working");
});

  app.get("/home", (req, res) => {
    res.json({ hello: "World" });
  });

  const start = async () => {
  //   try {
  //     const connectionDB = await mongoose.connect(
  //       "mongodb+srv://rushabhhirave_db_user:YOUR_PASSWORD@cluster0.2yxegcy.mongodb.net/RushZoom?retryWrites=true&w=majority&appName=Cluster0"
  //     );

  //     console.log(`MongoDB Host: ${connectionDB.connection.host}`);

      server.listen(app.get("port"), () => {
        console.log("Listening on port 3000");
      })};
  //   } catch (err) {
  //     console.error("MongoDB Error:", err);
  //   }
  // };

  start();

