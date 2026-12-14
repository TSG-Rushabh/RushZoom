import React, { useEffect, useRef, useState } from "react";
import "../styles/VideoComponent.css";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import io from "socket.io-client";
import IconButton from "@mui/material/IconButton";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import Badge from "@mui/material/Badge";
import { useNavigate, useParams } from "react-router-dom";
import server from "../environment";


const connections = {};
const pendingIceCandidates = {};

const peerConfigConnections = {
iceServers: [
{
urls: "stun:stun.l.google.com:19302",
},
],
};

const syncPeerConnectionTracks = (connection, stream) => {

    const tracks = stream.getTracks();
    const senders = connection.getSenders();

    tracks.forEach((track) => {

        const sender = senders.find(
            (s) => s.track?.kind === track.kind
        );

        if (sender) {
            sender.replaceTrack(track).catch(console.error);
        } else {
            connection.addTrack(track, stream);
        }

    });

    senders.forEach((sender) => {
        if (
            sender.track &&
            !tracks.some((track) => track.kind === sender.track.kind)
        ) {
            sender.replaceTrack(null).catch(console.error);
        }
    });

};

export default function VideoMeet() {
const { url: roomId } = useParams();
const socketRef = useRef();
const socketIdRef = useRef();
const localVideoref = useRef();
const videoRef = useRef([]);
const remoteStreamsRef = useRef({});

const [videoAvailable, setVideoAvailable] = useState(true);
const [audioAvailable, setAudioAvailable] = useState(true);
const [video, setVideo] = useState(false);
const [audio, setAudio] = useState(false);
const [screen, setScreen] = useState(null);
const [showModal, setModal] = useState(true);
const [screenAvailable, setScreenAvailable] = useState(false);
const [messages, setMessages] = useState([]);
const [message, setMessage] = useState("");
const [newMessages, setNewMessages] = useState(3);
const [askForUsername, setAskForUsername] = useState(true);
const [username, setUsername] = useState("");
const [videos, setVideos] = useState([]);

useEffect(() => {
    getPermission();
}, []);

const getPermission = async () => {
    try {
        const videoPermission = await navigator.mediaDevices.getUserMedia({ video: true });
        setVideoAvailable(!!videoPermission);

        const audioPermission = await navigator.mediaDevices.getUserMedia({ audio: true });
        setAudioAvailable(!!audioPermission);

        setScreenAvailable(!!navigator.mediaDevices.getDisplayMedia);
    } catch (e) {
        console.log(e);
    }
};

useEffect(() => {
    if (video !== undefined && audio !== undefined) {
        getUserMedia();
    }
}, [video, audio]);

let  addMessage = (data , sender,socketIdSender) => {
    setMessages((prevMessages)=>[
        ...prevMessages,
        {sender:sender,data:data}
    ]);
    if(socketIdSender !== socketIdRef.current){
        setNewMessages((prevMessages)=> prevMessages + 1);
    } 
};

const gotMessageFromServer = (fromId, message) => {
    var signal = JSON.parse(message)

    if(fromId !== socketIdRef.current){
        const connection = connections[fromId];
        if (!connection) return;

        if(signal.sdp){
            connection.setRemoteDescription(new RTCSessionDescription(signal.sdp)).then(()=>{
                const pendingCandidates = pendingIceCandidates[fromId] || [];
                delete pendingIceCandidates[fromId];
                pendingCandidates.forEach((candidate) => {
                    connection.addIceCandidate(new RTCIceCandidate(candidate)).catch(console.error);
                });

                if(signal.sdp.type === "offer"){
                    connection.createAnswer().then((description)=>{
                        connection.setLocalDescription(description).then(()=>{
                            socketRef.current.emit("signal",fromId , JSON.stringify({
                                "sdp":connection.localDescription
                            }))
                        }).catch(e => console.log(e))                       })
                }
            }).catch(e => console.log(e))
        }

        if(signal.ice){
            if (connection.remoteDescription) {
                connection.addIceCandidate(new RTCIceCandidate(signal.ice)).catch(console.error);
            } else {
                pendingIceCandidates[fromId] = pendingIceCandidates[fromId] || [];
                pendingIceCandidates[fromId].push(signal.ice);
            }
        }
    }
};

const connectToSocketServer = () => {
    socketRef.current = io(server);

    socketRef.current.on("signal", gotMessageFromServer);
    socketRef.current.on("connect_error", (error) => {
        console.error("Could not connect to the meeting server:", error);
    });

    socketRef.current.on("connect", () => {

    socketIdRef.current = socketRef.current.id;

    socketRef.current.emit("join-call", roomId, username);

        socketRef.current.on("chat-message", (data, sender, socketIdSender) => {
        console.log("Chat event received:", data, sender);

        addMessage(data, sender, socketIdSender);
            });

        socketRef.current.on("user-left", (id) => {
            const connection = connections[id];
            if (connection) {
                connection.close();
                delete connections[id];
            }
            delete pendingIceCandidates[id];
            delete remoteStreamsRef.current[id];

            setVideos((currentVideos) => {
                const updatedVideos = currentVideos.filter((video) => video.socketId !== id);
                videoRef.current = updatedVideos;
                return updatedVideos;
            });
        });

        socketRef.current.on("user-joined", (id, clients) => {
            console.log("USER JOINED:", id);
            console.log("ALL USERS:", clients);
            console.log("MY ID:", socketIdRef.current);
            clients.forEach((client) => {

    const socketListed =
        typeof client === "string"
            ? client
            : client.socketId;

    console.log("Creating connection for:", socketListed);

                if (socketListed === socketIdRef.current || connections[socketListed]) return;

    connections[socketListed] = new RTCPeerConnection(peerConfigConnections);

                connections[socketListed].onicecandidate = (event) => {
                    if (event.candidate !== null) {
                        socketRef.current.emit("signal", socketListed, JSON.stringify({ ice: event.candidate }));
                    }
                };

                connections[socketListed].ontrack = (event) => {
                    const remoteStream =
                        event.streams[0] ||
                        remoteStreamsRef.current[socketListed] ||
                        new MediaStream();
                    if (!event.streams[0] && !remoteStream.getTracks().some((track) => track.id === event.track.id)) {
                        remoteStream.addTrack(event.track);
                    }
                    remoteStreamsRef.current[socketListed] = remoteStream;

                    setVideos((currentVideos) => {
                        const existingVideo = currentVideos.find(
                            (video) => video.socketId === socketListed
                        );
                        const updatedVideos = existingVideo
                            ? currentVideos.map((video) =>
                                  video.socketId === socketListed
                                      ? { ...video, stream: remoteStream }
                                      : video
                              )
                            : [
                                  ...currentVideos,
                                  {
                                      socketId: socketListed,
                                      stream: remoteStream,
                                      autoPlay: true,
                                      playsInline: true,
                                  },
                              ];

                        videoRef.current = updatedVideos;
                        return updatedVideos;
                    });
                };

                if (window.localStream !== undefined && window.localStream !== null) {
                    syncPeerConnectionTracks(connections[socketListed], window.localStream);
                } else {
                    
                    let blackSilence = (...args)=> new MediaStream([black(...args),silence()]);
                    window.localStream = blackSilence();
                    syncPeerConnectionTracks(connections[socketListed], window.localStream);
                }
            });

            if (id === socketIdRef.current) {
    Object.keys(connections).forEach((id2) => {

        if (id2 === socketIdRef.current) return;

        connections[id2]
            .createOffer()
            .then((description) => {
                return connections[id2]
                    .setLocalDescription(description)
                    .then(() => {
                        socketRef.current.emit(
                            "signal",
                            id2,
                            JSON.stringify({
                                sdp: connections[id2].localDescription
                            })
                        );
                    });
            })
            .catch(console.error);

    });
}
        });
    });
}

const getMedia = async () => {
    setAskForUsername(false);

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: videoAvailable,
            audio: audioAvailable
        });

        window.localStream = stream;

        if (localVideoref.current) {
            localVideoref.current.srcObject = stream;
        }

        setVideo(videoAvailable);
        setAudio(audioAvailable);

        connectToSocketServer();

    } catch (error) {
        console.error("Error accessing camera/microphone:", error);
    }
};

const getUserMediaSuccess = (stream) => {
     try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        localVideoref.current.srcObject = stream

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            syncPeerConnectionTracks(connections[id], stream)
        }
    
};

const getUserMedia = () => {
    if ((video && videoAvailable) || (audio && audioAvailable)) {
        navigator.mediaDevices
            .getUserMedia({ video: video, audio: audio })
            .then(getUserMediaSuccess)
            .catch((e) => console.log(e));
    } else {
        try {
            let tracks = localVideoref.current.srcObject.getTracks();
            tracks.forEach((track) => track.stop());
        } catch (e) {
            /* ignore */
        }
    }
};

 let silence = () => {
        let ctx = new AudioContext()
        let oscillator = ctx.createOscillator()
        let dst = oscillator.connect(ctx.createMediaStreamDestination())
        oscillator.start()
        ctx.resume()
        return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false })
    }
    let black = ({ width = 640, height = 480 } = {}) => {
        let canvas = Object.assign(document.createElement("canvas"), { width, height })
        canvas.getContext('2d').fillRect(0, 0, width, height)
        let stream = canvas.captureStream()
        return Object.assign(stream.getVideoTracks()[0], { enabled: false })
    }

    let routeTo = useNavigate();

    let handleVideo = () =>{
        setVideo(!video);
    }

    let handleAudio = () =>{
        setAudio(!audio);
    }

    let getDisplayMediaSuccess = (stream) => {
    try {
        window.localStream.getTracks().forEach(track => track.stop());
    } catch (e) {
        console.log(e);
    }

    window.localStream = stream;
    localVideoref.current.srcObject = stream;

    for (let id in connections) {
        if (id === socketIdRef.current) continue;

        syncPeerConnectionTracks(connections[id], stream);

        connections[id].createOffer()
            .then(description => {
                return connections[id].setLocalDescription(description);
            })
            .then(() => {
                socketRef.current.emit(
                    "signal",
                    id,
                    JSON.stringify({
                        sdp: connections[id].localDescription
                    })
                );
            })
            .catch(console.error);
    }

    stream.getTracks().forEach(track => {
        track.onended = () => {
            setScreen(false);
            getUserMedia();
        };
    });
};

    let getDisplayMedia = () =>{
        if(screen){
            if(navigator.mediaDevices.getDisplayMedia){
                navigator.mediaDevices.getDisplayMedia({video:true , audio:true}).
                then(getDisplayMediaSuccess)
                .then((stream)=>{ })
                .catch((e) => console.log(e));
            }
        }}

    let handleScreen = () =>{
        setScreen(!screen);
    }

    useEffect(() =>{
        if(screen === true){
            getDisplayMedia();
        }
    },[screen])

    let handleEndCall = () =>{
        try{
            let tracks = localVideoref.current.srcObject.getTracks();
            tracks.forEach(track => track.stop())
        } catch (e) {}
        routeTo("/home");

    }

    let SendMessage = () => {
    const trimmedMessage = message.trim();

    

    if (!trimmedMessage || !socketRef.current?.connected) {
        return;
    }

    console.log("Sending:", trimmedMessage);
    console.log("Socket Connected:", socketRef.current.connected);
    console.log("Socket ID:", socketRef.current.id);

    socketRef.current.emit("chat-message", trimmedMessage, username);
    addMessage(trimmedMessage, username, socketIdRef.current);

    setMessage("");
}

return askForUsername === true ? (
    <div>
        <h2>Enter to the Lobby</h2>
        <TextField id="outlined-basic" label="username" value={username} onChange={(e) => setUsername(e.target.value)} variant="outlined" />
        <Button variant="contained" onClick={getMedia}>
            Connect
        </Button>

        <div>
            <p className="lobbyUsername">{username}</p>
            <video ref={localVideoref} autoPlay muted />
        </div>
    </div>
) : (
    <>
    <div className="meetVideoContainer">
        <div
    className="chatRoom"
    style={{ display: showModal ? "block" : "none" }}
    >
    <h2>Chat Room</h2>
    <div className="chattingArea">
    <div className="chattingDisplay">
    {messages.map((item, index) => (
        <div key={index} style={{ marginBottom: "10px" }}>
            <strong>{item.sender}:</strong> {item.data}
        </div>
    ))}
</div>
    <TextField id="Enter Your Message" label="Enter Your Message" variant="outlined" value={message} onChange={(e)=>setMessage(e.target.value)}/>
    <Button variant="contained" onClick={SendMessage}>
        Send
    </Button>
    </div>
    
        </div>

    <div className="buttonContainer">
        <IconButton onClick={handleVideo} styles={{color:"white"}}>
            {(video === true) ? <VideocamIcon/> : <VideocamOffIcon/>}
        </IconButton>
        <IconButton   onClick={handleEndCall}styles={{color:"red"}}>
            <CallEndIcon/>
        </IconButton>
        <IconButton  onClick={handleAudio}styles={{color:"white"}}>
            {(audio === true) ? <MicIcon/> : <MicOffIcon/>}
        </IconButton>
        {screenAvailable === true ? 
        <IconButton onClick={handleScreen} styles={{color:"white"}}>
            {screen === true ? <ScreenShareIcon/> : <StopScreenShareIcon/>}
            </IconButton> : <></> }

        <Badge badgeContent={newMessages} max={999} color="secondary">
            <IconButton
            onClick={() => {
            console.log("Chat clicked");
            setModal(!showModal);
                }}
>
            <ChatIcon />
        </IconButton>
        </Badge>
    </div>
    <span className="localVideoName">{username}</span>
    <video className="localVideo" ref={localVideoref} autoPlay muted></video>
    
    {videos.map((video) => (
    <div  className="conferrenceView" key={video.socketId} >
        {/* <h2>{video.socketId}</h2> */}
        <video
            className="meetUserVideo"
            data-socket={video.socketId}
            autoPlay
            playsInline
            ref={(ref) => {
                if (ref && video.stream) {
                    ref.srcObject = video.stream;
                }
            }}
        />
    </div>
))}
</div>
    </>

    
);

}


