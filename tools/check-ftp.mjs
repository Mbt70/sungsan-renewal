import * as ftp from "basic-ftp";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local.env" });

async function check() {
    const client = new ftp.Client();
    try {
        await client.access({
            host: process.env.CAFE24_HOST,
            user: process.env.CAFE24_USER,
            password: process.env.CAFE24_PASSWORD,
            port: parseInt(process.env.CAFE24_FTP_PORT || "21"),
            secure: false
        });

        console.log("Listing /");
        const list = await client.list("/");
        list.forEach(item => console.log(item.name, item.isDirectory ? "(DIR)" : "(FILE)"));

        console.log("Listing /www");
        try {
            const wList = await client.list("/www");
            wList.forEach(item => console.log(item.name, item.isDirectory ? "(DIR)" : "(FILE)"));
        } catch(e) {}

    } catch (err) {
        console.error(err);
    } finally {
        client.close();
    }
}

check();
