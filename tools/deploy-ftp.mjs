import * as ftp from "basic-ftp";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config({ path: ".env.local.env" });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localCssFile = path.resolve(__dirname, "../www/theme/sungsan/css/sungsan.css");
const localHeadPhp = path.resolve(__dirname, "../www/theme/sungsan/head.php");

async function deploy() {
    const client = new ftp.Client();
    client.ftp.verbose = true;
    try {
        console.log("Connecting to FTP...");
        await client.access({
            host: process.env.CAFE24_HOST,
            user: process.env.CAFE24_USER,
            password: process.env.CAFE24_PASSWORD,
            port: parseInt(process.env.CAFE24_FTP_PORT || "21"),
            secure: false
        });
        console.log("Connected to FTP.");

        const remoteThemeDir = "/www/gnuboard5/theme/sungsan";
        const remoteCssDir = `${remoteThemeDir}/css`;

        await client.ensureDir(remoteThemeDir);
        console.log(`Uploading head.php...`);
        await client.uploadFrom(localHeadPhp, "head.php");

        await client.ensureDir(remoteCssDir);
        console.log(`Uploading sungsan.css...`);
        await client.uploadFrom(localCssFile, "sungsan.css");

        console.log("Upload completed successfully!");
    } catch (err) {
        console.error("FTP deployment failed:", err);
        process.exit(1);
    } finally {
        client.close();
    }
}

deploy();
