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

type Side = "BUY" | "SELL";

const BIDS : Order[] = [];
const ASKS : Order[] = [];

function putOrderInOrderbook(price : number, quantity : number, orderbook : Order[]) {

}

function fillOrder(user : User, price : number, quantity : number, side : Side) {
    if(side === "BUY") {
        let bestAskPrice = ASKS[ASKS.length - 1]?.price;
        let bestAskQuantity = ASKS[ASKS.length - 1]?.quantity;
        let bestAskUserId = ASKS[ASKS.length - 1]?.userId;

        let bestAskUser = USERS.find((user) => user.id === bestAskUserId);

        // check whether order can be filled
        if(ASKS.length === 0 || bestAskPrice > price) {
            putOrderInOrderbook(price, quantity, BIDS);
            return ;
        }

        //  order can be filled
        if(bestAskPrice <= price) {
            if(bestAskQuantity >= quantity) {
                ASKS[ASKS.length - 1]?.quantity -= quantity;
                if(ASKS[ASKS.length - 1]?.quantity === 0) ASKS.pop();

                user.dashboard.balance -= (bestAskPrice * quantity);
                user.dashboard.quantity += quantity;

                bestAskUser.dashboard.quantity -= quantity;
                bestAskUser.dashboard.balance += (bestAskPrice * quantity);
            } else {   // order can be partially filled at this best price
                let remainingQuantity = quantity - bestAskQuantity;

                user.dashboard.quantity += bestAskQuantity;
                user.dashboard.balance -= (bestAskPrice * bestAskQuantity);

                bestAskUser.dashboard.quantity -= bestAskQuantity;
                bestAskUser.dashboard.balance += (bestAskPrice * bestAskQuantity);

                ASKS.pop();

                fillOrder(user, price, remainingQuantity, "BUY");
            }
        }
    } else {
        let bestBidPrice = BIDS[BIDS.length - 1]?.price;
        let bestBidQuantity = BIDS[BIDS.length - 1]?.quantity;
        let bestBidUserId = BIDS[BIDS.length - 1]?.userId;

        let bestBidUser = USERS.find((user) => user.id === bestBidUserId);

        // check whether the order can be filled
        if(BIDS.length === 0 || bestBidPrice < price) {
            putOrderInOrderbook(price, quantity, ASKS);
            return ;
        }

        // order can be filled
        if(bestBidPrice >= price) {
            if(bestBidQuantity >= quantity) {
                BIDS[BIDS.length - 1]?.quantity -= quantity;
                if(BIDS[BIDS.length - 1]?.quantity === 0) BIDS.pop();

                user.dashboard.balance += (price * quantity);
                user.dashboard.quantity -= quantity;

                bestBidUser.dashboard.balance -= (price * quantity);
                bestBidUser.dashboard.quantity += quantity;
            } else {   // order can be partially filled at this best price
                let remainingQuantity = quantity - bestBidQuantity;

                user.dashboard.quantity -= bestBidQuantity;
                user.dashboard.balance += (price * bestBidQuantity);

                bestBidUser.dashboard.quantity += bestBidQuantity;
                bestBidUser.dashboard.balance -= (price * bestBidQuantity);

                BIDS.pop();

                fillOrder(user, price, remainingQuantity, "SELL");
            }
        }
    }
}

app.use(express.json());

app.get('/dashboard', (req : Request, res : Response) => {
    const username : string = req.body.username;

    const user = USERS.find((user) => user.username === username);
    if(!user) return res.status(404).json({message: "User with this username doesn't exist"});

    return res.status(200).json({dashboard: user.dashboard});
})

app.post('/limit', (req : Request, res : Response) => {
    const username : string = req.body.username;
    const price : number = parseInt(req.body.price);
    const quantity : number = parseInt(req.body.quantity);
    const side : Side = req.body.side;

    const user = USERS.find((user) => user.username === username);
    if(!user) return res.status(404).json({message: "User with this username doesn't exist"});

    if(side === "BUY") {
        const currentBalance = user.dashboard.balance;
        if(currentBalance < price * quantity) return res.status(400).json({message: "Insufficient Balance, Order can't be placed!!"});

        fillOrder(user, price, quantity, "BUY");
    } else {
        const currentQuantity = user.dashboard.quantity;
        if(currentQuantity < quantity) return res.status(400).json({message: "Insufficient Quantity, Order can't be placed!!"});

        fillOrder(user, price, quantity, "SELL");
    }
})

app.listen(PORT, () => {
    console.log(`Server is running on port: ${PORT}`);
})