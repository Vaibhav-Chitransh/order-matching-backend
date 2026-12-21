import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv'
const app = express();

dotenv.config();

const PORT = process.env.PORT;

const TICKER = "BTC";

interface Dashboard {
    ticker: string,
    quantity: number,
    balance: number,
    reservedQuantity: number,
    reservedBalance: number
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
        balance: 1000,
        reservedQuantity: 0,
        reservedBalance: 0
    }
}, {
    id: 2,
    username: "cheryl",
    dashboard: {
        ticker: TICKER,
        quantity: 6,
        balance: 1400,
        reservedQuantity: 0,
        reservedBalance: 0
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

function reserveAssets(user : User, price : number, quantity : number, side : Side) {
    if(side === "BUY") {
        let requiredBalance = price * quantity;
        if(user.dashboard.balance < requiredBalance) return false;

        user.dashboard.balance -= requiredBalance;
        user.dashboard.reservedBalance += requiredBalance;
    } else {
        if(user.dashboard.quantity < quantity) return false;

        user.dashboard.quantity -= quantity;
        user.dashboard.reservedQuantity += quantity;
    }

    return true;
}

function putOrderInOrderbook(price : number, quantity : number, orderbook : Order[], side : Side, userId : number) {
    let low = 0;
    let high = orderbook.length;

    while(low < high) {
        let mid = Math.floor((low + high) / 2);

        if(side === "BUY") {
            // orderbook will be increasingly sorted with price
            if(orderbook[mid].price < price) low = mid + 1;
            else high = mid;
        } else {
            // orderbook will be decreasingly sorted with price
            if(orderbook[mid].price > price) low = mid + 1;
            else high = mid;
        }
    }

    orderbook.splice(low, 0, {price, quantity, userId});
}


function fillOrder(user : User, price : number, quantity : number, side : Side) {
    let orderbook = side === "BUY" ? ASKS : BIDS;
    let ownOrderbook = side === "BUY" ? BIDS : ASKS;

    let remainingQuantity = quantity;

    while(remainingQuantity > 0 && orderbook.length > 0) {

        let bestOrder = orderbook[orderbook.length - 1];

        // check whether order can be filled
        if(side === "BUY" && bestOrder.price > price) break;
        if(side === "SELL" && bestOrder.price < price) break;

        // check whether both orders belong to same user
        if(bestOrder.userId === user.id) break;

        let bestOrderUser = USERS.find((user) => user.id === bestOrder.userId);

        if(!bestOrderUser) throw new Error("User not found");

        let tradedQuantity = Math.min(remainingQuantity, bestOrder.quantity);
        let executionPrice = bestOrder.price;

        if(side === "BUY") {
            user.dashboard.balance -= (executionPrice * tradedQuantity);
            user.dashboard.quantity += tradedQuantity;

            bestOrderUser.dashboard.quantity -= tradedQuantity;
            bestOrderUser.dashboard.balance += (executionPrice * tradedQuantity);
        } else {
            user.dashboard.balance += (executionPrice * tradedQuantity);
            user.dashboard.quantity -= tradedQuantity;

            bestOrderUser.dashboard.balance -= (executionPrice * tradedQuantity);
            bestOrderUser.dashboard.quantity += tradedQuantity;
        }

        remainingQuantity -= tradedQuantity;
        bestOrder.quantity -= tradedQuantity;

        // remove completely filled order
        if(bestOrder.quantity === 0) {
            orderbook.pop();
        }
    }

    // put remaining quantity in orderbook
    if(remainingQuantity > 0) {
        putOrderInOrderbook(price, remainingQuantity, ownOrderbook, side, user.id);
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

    if(side !== "BUY" && side !== "SELL") return res.status(400).json({message: "Invalid order side"});

    if(!Number.isFinite(price) || !Number.isFinite(quantity) || price <= 0 || quantity <= 0) return res.status(400).json({message: "Invalid price or quantity"});

    const isReserved = reserveAssets(user, price, quantity, side);

    if(!isReserved) {
        return res.status(400).json({message: side === "BUY" ? "Insufficient Balance, Order can't be placed!!" : "Insufficient Quantity, Order can't be placed!!"});
    }

    fillOrder(user, price, quantity, side);
    return res.status(201).json({BIDS, ASKS});
})


app.listen(PORT, () => {
    console.log(`Server is running on port: ${PORT}`);
})