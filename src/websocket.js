import { configuration } from '../env.js';
import { WebSocketServer } from 'ws';
import { spawnFfmpeg } from './ffmpeg.js';
import { createServer } from 'http';
import fs from "node:fs/promises"
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { __dirname } from '../path.js';
import WebSocket from 'ws';
import { watch, existsSync } from "node:fs";

let streamer = ""
let chatMessage = []

const server = createServer();
// 1. Initialize two independent WebSocket servers (no independent port mapping)
const wsStream = new WebSocketServer({ noServer: true });
const wsChat = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });
const wsInfo = new WebSocketServer({ noServer: true })


wsStream.on('connection', async function connection(ws, req) {

	const currentStreamer = streamer

	//create directory
	await fs.mkdir(path.resolve(__dirname, "public", currentStreamer))

	//create ffmpeg for above dir
	const ffmpegObject = spawnFfmpeg(currentStreamer);

	//on receiving blobs
	ws.on('message', function message(data) {
		if (ffmpegObject.exitCode === null && ffmpegObject.stdin.writable && !ffmpegObject.stdin.destroyed) {
			const chunk = Buffer.from(data);
			//handle backpressure
			if (!ffmpegObject.stdin.write(chunk)) {
				ws.pause();
				ffmpegObject.stdin.once('drain', () => {
					ws.resume();
				});
			}
			// ffmpegObject.stdin.write(Buffer.from(data));
		}
	});

	let streamAlreadyCleaned = false
	const handleStreamCleanup = async () => {
		if (streamAlreadyCleaned) return;
		streamAlreadyCleaned = true
		//destroy ffmpeg
		await new Promise((resolve, reject) => {

			const cleanAndResolve = () => {
				clearTimeout(timeout);
				ffmpegObject.off('close', cleanAndResolve);
				ffmpegObject.off('error', cleanAndResolve);
				resolve();
			};

			const killFunc = () => {
				if (!ffmpegObject.killed) ffmpegObject.kill('SIGKILL')
				cleanAndResolve()
			}

			const timeout = setTimeout(killFunc, 2000);

			ffmpegObject.once('close', cleanAndResolve)

			ffmpegObject.once('error', cleanAndResolve)

			//close ffmpeg
			if (ffmpegObject && ffmpegObject.stdin.writable && !ffmpegObject.stdin.destroyed) {
				ffmpegObject.stdin.end();
			} else { //already closed
				killFunc()
			}
		})
		//delete stream folder
		await fs.rm(path.resolve(__dirname, "public", currentStreamer), { recursive: true, force: true })
		//reset streamer
		if (streamer === currentStreamer) {
			streamer = "";
		}
		console.log("streamer reset")
		//notify stream closed
		sendCurrentState()

	};

	ws.on('close', (code, reason) => {
		console.log("[Stream] ws closed : ", code, reason)
		console.log('[Stream] CLOSED:', {
			code,
			reason: reason.toString(),
			streamer: currentStreamer,
			ffmpegExitCode: ffmpegObject.exitCode,
			ffmpegKilled: ffmpegObject.killed
		});
		handleStreamCleanup()
	});
	ws.on('error', (error) => {
		console.log("[Stream] ws error : ", error)
		handleStreamCleanup()
	});

	const playlistPath = path.resolve(
		__dirname,
		"public",
		currentStreamer,
		currentStreamer + ".m3u8"
	);

	// let watcher = watch(playlistPath, (eventType, filename) => {
	// 	if (filename === (currentStreamer + '.m3u8')) {
	// 		if (existsSync(playlistPath)) {
	// 			watcher.close();
	// 			sendCurrentState();
	// 		}
	// 	}
	// });

	const streamDir = path.resolve(
		__dirname,
		"public",
		currentStreamer
	);
	const playlistName = currentStreamer + ".m3u8";
	const watcher = watch(streamDir, (eventType, filename) => {
		if (filename?.toString() === playlistName) {
			console.log("[Stream] Playlist created");

			watcher.close();
			sendCurrentState();
		}
	});

});


wsChat.on('connection', function connection(ws, req) {
	const broadcastOnline = () => {
		const online = wsChat.clients.size;

		wsChat.clients.forEach((client) => {
			if (client.readyState === WebSocket.OPEN) {
				client.send(JSON.stringify({ online : online }));
			}
		});
	};
	broadcastOnline()
	//on connecting send all previous messages
	ws.send(JSON.stringify(chatMessage))
	//on receiving new message
	ws.on('message', function message(data, isBinary) {
		//block if data is not string
		if (isBinary) {
			return
		}
		// ({id : this.userid(), color : this.usercolor(), message : message})
		const comingMessage = JSON.parse(data.toString())
		// console.log(comingMessage)
		if (!comingMessage?.message?.trim()) {
			return;
		}
		
		//push into chatMessage
		chatMessage.push(comingMessage)
		//keep only 100 messages
		if (chatMessage.length > 80) {
			chatMessage = chatMessage.slice(-80)
		}
		// Broadcast incoming text/messages to everyone else in this chat room
		wsChat.clients.forEach(function each(client) {
			if (client.readyState === WebSocket.OPEN) {
				try {
					client.send(JSON.stringify(comingMessage));
				} catch (err) {
					console.log(err)
				}
			}
		});
	});

	ws.on('close', () => {
		broadcastOnline()
		console.log(`[Chat] User left room`);
	});

	ws.on('error', console.error);
});


wsInfo.on('connection', function connection(ws, req) {
	//send streamer uuid or null
	ws.send(streamer)

	ws.on('close', () => {
		console.log(`info conn. closed`);
	});

	ws.on('error', console.error);
});



server.on('upgrade', function upgrade(request, socket, head) {
	// Split pathname into segments (e.g., "/chat/123-uuid" -> ["", "chat", "123-uuid"])
	const pathSegments = request.url.split('/');

	//stream route
	if (pathSegments[1] === 'stream') {

		// CRITICAL CHECK: Block duplicate connections immediately
		if (streamer !== "") {
			console.log(`[Blocked] Duplicate streaming attempt`);
			socket.write('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n');
			socket.destroy();
			return;
		}

		streamer = randomUUID()
		console.log("[wsStream] streamer id : ", streamer)

		console.log('[UPGRADE]', {
			url: request.url,
			remoteAddress: request.socket.remoteAddress,
			userAgent: request.headers['user-agent']
		});

		wsStream.handleUpgrade(request, socket, head, function done(ws) {
			wsStream.emit('connection', ws, request);
		});

		return;
	}

	//chat route
	if (pathSegments[1] === 'chat') {

		// No strict lock logic applied here: many users can chat together
		wsChat.handleUpgrade(request, socket, head, function done(ws) {
			wsChat.emit('connection', ws, request);
		});
		return;
	}

	//get current stream info route
	if (pathSegments[1] === 'info') {


		wsInfo.handleUpgrade(request, socket, head, function done(ws) {
			wsInfo.emit('connection', ws, request);
		});

		return;
	}

	//neither stream nor chat
	socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
	socket.destroy();
});


// Start listening on the port
server.listen(configuration.WS_PORT, () => {
	console.log(`Server listening on port ${configuration.WS_PORT}`);
});

function sendCurrentState() {
	wsInfo.clients.forEach(function each(client) {
		if (client.readyState === WebSocket.OPEN) {
			client.send(streamer);
		}
	});
}

const allServers = [ wsChat, wsInfo]
for(const wss of allServers){
	wss.on("connection", (ws) => {
		ws.isAlive = true
		ws.on("pong", () => ws.isAlive = true)
	})
}

setInterval(() => {
	for(const wss of allServers) {
		wss.clients.forEach((ws) => {
			if(!ws.isAlive) return ws.terminate()
			ws.isAlive = false
			ws.ping()
		})
	}
}, 10000)

server.on('close', () => {
	console.log('[SERVER] HTTP server closed');
});

process.on('SIGTERM', () => {
	console.log('[PROCESS] SIGTERM');
});

process.on('SIGINT', () => {
	console.log('[PROCESS] SIGINT');
});