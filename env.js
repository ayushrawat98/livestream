import { configDotenv } from "dotenv";

configDotenv()

export const configuration = {
	ENV : process.env.ENV || "PROD",
	PORT : process.env.PORT || 3000,
	FFMPEG : process.env.FFMPEG || "ffmpeg",
	WS_PORT : process.env.WS_PORT || 8080
}