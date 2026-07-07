require('dotenv').config()
const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 3000;
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const jwt = require('jsonwebtoken');
app.use(cors());
app.use(express.json());


const serviceAccount = require("./smart-deals-firebase-adminsdk.json");

initializeApp({
  credential: cert(serviceAccount),
});

const logger = (req,res,next) => {
    next()
}
const verifyToken = async (req,res,next) =>{
    const authorization = req.headers.authorization
    if(!authorization){
        return res.status(401).send({message: 'Unathorize Access'})
    }
    const token = req.headers.authorization.split(' ')[1];
    console.log('This is token...', token)
    if(!token){
        return res.status(401).send({message: 'Unathorize Access'})
    }
    try{
        const userInfo = await getAuth().verifyIdToken(token);
        console.log(userInfo);
        req.token_email = userInfo.email ;
        next()
    }
    catch{
        return res.status(401).send({message: 'Unathorize Access'})
    }
    
}


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.gbbfjrz.mongodb.net/?appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

app.get('/', (req,res)=>{
    res.send('Smart deals server')
})
async function run() {
  try {
    
    await client.connect();
    // const db = client.db('smart-deals-db');
    // const productsCollection = db.collection('products');
    // app.post('/products', async(req,res) =>{
    //     const newProduct = req.body;
    //     const result = await productsCollection.insertOne(newProduct);
    //     res.send(result)
    // })
    const db = client.db('smart-deals-db');
    const productsCollection = db.collection('products');
    const bidsCollection = db.collection('bids');
    const userCollection = db.collection('users');
    // JWT TOKEN

    app.post('/getToken', (req,res)=>{
        const loggerEmail = req.body
        const token = jwt.sign({email: 'abc'}, process.env.JWT_SECRET, {expiresIn: '1h'});
        res.send({token: token})
    })
    app.get('/products', async(req,res)=>{
        
        const email = req.query.email;
        const query = {};
        if(email){
            query.email =  email
        }
        const cursor = productsCollection.find(query)
        const result = await cursor.toArray();
        res.send(result)
    })
    app.get('/leatestProducts', async(req,res)=>{
        const cursor = productsCollection.find().sort({created_at: -1}).limit(6);
        const result = await cursor.toArray();
        res.send(result)
    })
    app.get('/products/:id', async(req,res)=>{
        const id = req.params.id;
        const query = {_id: id};
        const result = await productsCollection.findOne(query);
        res.send(result)
    })
    app.get('/products/bids/:productID', verifyToken, async(req,res)=>{
        const productId = req.params.productID;
        const query = {product: productId};
        const cursor =  bidsCollection.find(query).sort({bid_price: -1});
        const result = await cursor.toArray();
        res.send(result)
    })
    app.post('/products', async(req,res)=>{
        console.log('headers in the post ',req.headers)
        const newProdcut = req.body;
        const result = await productsCollection.insertOne(newProdcut);
        res.send(result)
    })
    app.patch('/products/:id', async(req,res)=>{
        const id = req.params.id;
        const updateProduct = req.body
        const query = {_id : new ObjectId(id)}
        const update = {
            $set : {
                name: updateProduct.name,
                price: updateProduct.price
            }
        }
        const result = await productsCollection.updateOne(query,update);
        res.send(result)
    })
    app.delete('/products/:id', async(req,res) =>{
        const id = req.params.id;
        const query = {_id : new ObjectId(id)};
        const result = await productsCollection.deleteOne(query);
        res.send(result)
    })
    // Bids Collection
   app.get('/bids', logger, verifyToken, async (req, res) => {
    console.log(req.headers.authorization)
    const email = req.query.email;

    const query = {};

    if (email) {
        if(email !== req.token_email){
            return res.status(403).send({message: 'Forbidden Access'})
        }
        query.buyer_email = email;
    }

    const result = await bidsCollection.find(query).toArray();

    res.send(result);
});
    app.get('/bids/:id', async(req,res)=>{
        const id = req.params.id;
        const query = {_id: new ObjectId(id)};
        const result = await bidsCollection.findOne(query);
        res.send(result)
    })
    app.post('/bids', async(req,res)=>{
        const newBids = req.body;
        const result = await bidsCollection.insertOne(newBids);
        res.send(result)
    })

    

app.delete('/bids/:id', async (req, res) => {
  const id = req.params.id;

  let result = await bidsCollection.deleteOne({ _id: id });

  if (result.deletedCount === 0 && ObjectId.isValid(id)) {
    result = await bidsCollection.deleteOne({
      _id: new ObjectId(id),
    });
  }

  res.send(result);
});

    app.post('/users', async(req,res)=>{
        const newUser = req.body;
        const email = req.body.email;
        const query = {email : email};
        const existing = await userCollection.findOne(query);
        if(existing) {
            res.send({message: 'User Already existing'})
        }
        else {
          const result = await userCollection.insertOne(newUser);
        res.send(result)  
        }
        
    })
    // await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    
  }
}
run().catch(console.dir);
app.listen(port, () => {
    console.log(`Server is running on port : ${port}`)
} )