const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion,ObjectId } = require('mongodb');
const app = express();
const port = process.env.PORT || 3000;
require('dotenv').config()

//user: coffee-monster
//pass: EKxJY58plQU7mYFT
        //middleware
app.use(cors());
app.use(express.json());

        //mongo db er coder copy,paste
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.taikvqz.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    const usersCollection = client.db("medicineDB").collection("users");

    app.post("/users", async(req,res)=>{
    try{
      const email = req.body.email;
      const userExist = await usersCollection.findOne({email});
      if(userExist){
        const updateUserInfo = await usersCollection.updateOne(
          {email:email},
          {$set:{
            lastLogIn: new Date(),
          }},
          {upsert: true}
        )
        return res.status(200).send({message:"User Already Exists.."})
      }
      const userInfo = req.body;
      console.log(userInfo);
      const result = await usersCollection.insertOne(userInfo);
      res.status(200).send(result);
    }catch(error){
      res.status(500).send({message: "Internal Server Error"})
    }
      
    })
    app.get("/users/role/:email", async(req,res)=>{
      try{
        const email = req.params.email;
        const user = await usersCollection.findOne({email});
        if(!user){
          res.status(404).send({message: "User is not found", role: null});
        }
        return res.status(200).send({role: user.role});
      }catch(error){
        return res.status(500).send({message: "server error", role:null})
      }
    })
  
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.get("/", (req,res)=>{
        // server e show kore
    res.send("Medicine selling server is running")
})

app.listen(port, ()=>{
    // cmd te show kore
    console.log("Medicine Selling server is running on port:", port)
})
