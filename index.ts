import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv'
const app = express();

dotenv.config();

const PORT = process.env.PORT;

const TICKER = "BTC";

interface Dashboard {
    ticker: string,
    quantity: number,
    balance: number
}

interface User {
    id: number,
    username: string,
    dashboard: Dashboard
}

const USERS : User[] = [{
    id: 1,
    username: "vaibhav",
    dashboard: {
        ticker: TICKER,
        quantity: 10,
        balance: 1000
    }
}, {
    id: 2,
    username: "cheryl",
    dashboard: {
        ticker: TICKER,
        quantity: 6,
        balance: 1400
    }
}]

interface Order {
    price: number,
    quantity: number,
    userId: number
}

const BIDS : Order[] = [];
const ASKS : Order[] = [];

app.use(express.json());

app.get('/dashboard', (req : Request, res : Response) => {
    const username = req.body.username;

    const user = USERS.find((user) => user.username === username);
    if(!user) return res.status(404).json({message: "User with this username doesn't exist"});
    
    return res.status(200).json({dashboard: user.dashboard});
})

app.listen(PORT, () => {
    console.log(`Server is running on port: ${PORT}`);
})