import "dotenv/config";
import { createApp } from "./app";
createApp().listen(Number(process.env.PORT || 4000), () =>
	console.info(JSON.stringify({ event: "api_started" })),
);
