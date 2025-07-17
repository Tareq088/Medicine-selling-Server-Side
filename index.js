require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const app = express();
const stripe = require("stripe")(process.env.PAYMENT_GATEWAY_KEY);
const port = process.env.PORT || 3000;
const admin = require("firebase-admin");
// firebase admin for jwt
const serviceAccount = require("./medicine-selling-e-comme-firebase-adminsdk.json");
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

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
  },
});

async function run() {
  try {
    const usersCollection = client.db("medicineDB").collection("users");
    const medicinesCollection = client.db("medicineDB").collection("medicines");
    const cartsCollection = client.db("medicineDB").collection("carts");
    const ordersCollection = client.db("medicineDB").collection("orders");
    const paymentsCollection = client.db("medicineDB").collection("payments");
    const categoriesCollection = client.db("medicineDB").collection("categories");
    const advertisementsCollection = client.db("medicineDB").collection("advertisements");
    // verify firebase Token
    const verifyFbToken = async (req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res
          .status(401)
          .send({ message: "Unauthorized Access: NO Token" });
      }
      const token = authHeader.split(" ")[1];
      try {
        const decodedUser = await admin.auth().verifyIdToken(token);
        // console.log("decoded:", decoded);
        req.decoded = decodedUser;
        next();
      } catch (error) {
        // decode korte na parle, ot token ta valid kina
        return res.status(401).send({ message: "Unauthorized Access" });
      }
    };
                           // verify Email
    const verifyEmail = async (req, res, next) => {
      try {
        if (req.decoded.email == req.query.email) {
          next();
        }
        else{
          req.status(403).send({message: "Email is Not Ok"})
        }
      } catch (error) {
        return res.status(403).send({ message: "Forbidden Access" });
      }
    };
                  // verify seller Email
    const verifySellerEmail = async (req, res, next) => {
      try {
        if (req.decoded.email == req.query.sellerEmail) {
          next();
        }
        else{
          req.status(403).send({message: "Email is Not Ok"})
        }
      } catch (error) {
        return res.status(403).send({ message: "Forbidden Access" });
      }
    };
            // verify user Email
    const verifyUserEmail = async (req, res, next) => {
      try {
        if (req.decoded.email == req.query.userEmail) {
          next();
        }
        else{
          req.status(403).send({message: "Email is Not Ok"})
        }
      } catch (error) {
        return res.status(403).send({ message: "Forbidden Access" });
      }
    };
            // verify user Email
    const verifyAdminEmail = async (req, res, next) => {
      try {
        if (req.decoded.email == req.query.userEmail) {
          next();
        }
        else{
          req.status(403).send({message: "Email is Not Ok"})
        }
      } catch (error) {
        return res.status(403).send({ message: "Forbidden Access" });
      }
    };
                // verify seller
    const verifySeller = async (req, res, next) => {
      const email = req.decoded.email;
      const user = await usersCollection.findOne({ email });
      if (!user || user.role !== "seller") {
        return res
          .status(403)
          .send({ message: "forbidden access, You are not Seller Rolled" });
      }
      next();
    };
                // verify seller / Admin 
    const verifySellerAdmin = async (req, res, next) => {
      const email = req.decoded.email;
      const user = await usersCollection.findOne({ email });
      if (!user || (user.role !== "seller" && user.role !== "admin")) {
        return res
          .status(403)
          .send({ message: "forbidden access, You are not Seller Rolled" });
      }
      next();
    };
                         //verify admin
    const verifyAdmin = async (req, res, next) => {
      const email = req.decoded.email;
      const user = await usersCollection.findOne({ email });
      if (!user || user.role !== "admin") {
        return res.status(403).send({ message: "forbidden access, You are not Admin Rolled" });
      }
      next();
    };
                             //verify user
    const verifyUser = async (req, res, next) => {
      const email = req.decoded.email;
      const user = await usersCollection.findOne({ email });
      if (!user || user.role !== "user") {
        return res
          .status(403)
          .send({ message: "forbidden access, You are not User Rolled" });
      }
      next();
    };
          //login korar somoy users er data post hbe, so no jwt
    app.post("/users", async (req, res) => {
      try {
        const email = req.body.email;
        const userExist = await usersCollection.findOne({ email });
        if (userExist) {
          const updateUserInfo = await usersCollection.updateOne(
            { email: email },
            {
              $set: {
                lastLogIn: new Date().toISOString(),
              },
            },
            { upsert: true }
          );
          return res.status(200).send({ message: "User Already Exists.." });
        }
        const userInfo = req.body;
        // console.log(userInfo);
        const result = await usersCollection.insertOne(userInfo);
        res.status(200).send(result);
      } catch (error) {
        res.status(500).send({ message: "Internal Server Error" });
      }
    });
    // to get all users by admin
    app.get("/users", verifyFbToken, verifyAdmin, async (req, res) => {
      try {
        // je nijei admin tar email ta ami ekhane dekhabo na. tai firebase token theke tar mail ta paichi
        const filter = {
          email: {
            $ne: req.decoded.email,
          },
        };
        const users = await usersCollection.find(filter).toArray();
        if (!users) return res.status(404).send({ message: "No User" });
        return res.status(200).send(users);
      } catch (error) {
        res.status(500).send({ message: "Internal Server Error" });
      }
    });
            // for invoice page i need users info by orderId
    app.get("/users/byOrderId",verifyFbToken,verifyUser, async (req, res) => {
      const { orderId } = req.query;
      const order = await ordersCollection.findOne({ _id: new ObjectId(orderId) });
      if (!order) return res.status(404).send({ message: "Order not found" });
      const user = await usersCollection.findOne({ email: order.userEmail });
      res.send(user);
    });
          // to get users role by email(useUserRole (custom Hook) e use hoi, so no jwt)
    app.get("/users/role/:email", async (req, res) => {
      try {
        const email = req.params.email;
        const user = await usersCollection.findOne({ email });
        // if (!user) {
        //   return res.status(404).send({ message: "User is not found", role: null });
        // }
        return res.status(200).send({ role: user.role });
      } catch (error) {
        return res.status(500).send({ message: "server error", role: null });
      }
    });
          // edit users role by admin
    app.patch("/users/role/:email",verifyFbToken,verifyAdmin, async (req, res) => {
      const updatedRole = req.body.role;
      // console.log(updatedRole);
      const email = req.params.email;
      const filter = { email: email };
      const updatedDoc = {
        $set: {
          role: updatedRole,
        },
      };
      const result = await usersCollection.updateOne(filter, updatedDoc, {
        upsert: true,
      });
      res.send(result);
    });
    // Get all categories
    app.get('/categories',verifyFbToken,verifySellerAdmin, async (req, res) => {
      const categories = await categoriesCollection.find().toArray();
      res.send(categories);
    });
    // Add category
    app.post('/categories',verifyFbToken,verifyAdmin, async (req, res) => {
      const {categoryName, categoryImage} = req.body;
       // Count medicines matching this category
      const medicineCount = await medicinesCollection.countDocuments({ category: categoryName });
      const result = await categoriesCollection.insertOne({
        categoryName, categoryImage, medicineCount,
      });
      res.send(result);
    });
    // Update category
    app.patch('/categories/:id',verifyFbToken,verifyAdmin, async (req, res) => {
      const id = req.params.id;
      const data = req.body;
      const result = await categoriesCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: data }
      );
      res.send(result);
    });
      // Delete category
    app.delete('/categories/:id',verifyFbToken,verifyAdmin, async (req, res) => {
      const id = req.params.id;
      const result = await categoriesCollection.deleteOne({ _id: new ObjectId(id) });
      res.send(result);
    });
              // Import and use routes, passing the collection
    app.post("/medicines",verifyFbToken,verifySeller, async (req, res) => {
      try {
        const medicine = req.body;
        // Optional: Basic validation
        if ( !medicine.itemName  || !medicine.price ||!medicine.image) {
          return res.status(400).json({ success: false, message: "Missing required fields" });
        }
        medicine.createdAt = new Date();
        const result = await medicinesCollection.insertOne(medicine);
        res.status(201).json({ success: true, insertedId: result.insertedId });
      } catch (err) {
        console.error("❌ Failed to add medicine:", err);
        res.status(500).json({ success: false, message: "Internal Server Error" });
      }
    });
              // get all medicined for shop page, in shop page
    app.get("/medicines",verifyFbToken,verifyUser, async (req, res) => {
      const { search = "", sort = "asc", page = 0, size = 10 } = req.query;
      console.log(req.query)
      console.log(parseInt(page), parseInt(size))
      try {
        const query = {
          $or: [
            { itemName: { $regex: search, $options: "i" } },
            { genericName: { $regex: search, $options: "i" } },
            { company: { $regex: search, $options: "i" } }
          ]
        };
        const sortOption = sort === "desc" ? -1 : 1;
        const totalMedicines = await medicinesCollection.countDocuments(query);  // ✅ total count
        const medicines = await medicinesCollection
          .find(query)
          .sort({ price: sortOption })
          .skip(parseInt(page) * parseInt(size))      // ✅ skip logic = page * size
          .limit(parseInt(size))                      // ✅ limit logic = size
          .toArray();
        // console.log(medicines)
        res.send({ medicines, totalMedicines });      // ✅ send count with data
      } catch (error) {
        res.status(500).send({ message: "Internal server error" });
      }
    });

            // get seller medicine by email
    app.get("/medicines/email", verifyFbToken, verifySellerEmail, verifySeller, async(req, res) => {
      try {
        const { sellerEmail, search = "", sort = "asc", page = 0, size = 10 } = req.query;

        const query = {};
        if (sellerEmail) {
          query.sellerEmail = sellerEmail;
        }
        if (search) {
          const regex = { $regex: search, $options: "i" };
          query.$or = [
            { itemName: regex },
            { genericName: regex },
            { company: regex },
            { description: regex },
          ];
        }

        const sortOption = { price: sort === "desc" ? -1 : 1 };
        
        // ✅ Total count
        const totalMedicines = await medicinesCollection.countDocuments(query);

        // ✅ Apply pagination with skip and limit
        const medicines = await medicinesCollection
          .find(query)
          .sort(sortOption)
          .skip(parseInt(page) * parseInt(size))
          .limit(parseInt(size))
          .toArray();

        res.status(200).send({ medicines, totalMedicines });  // ✅ return total count
      } catch (error) {
        res.status(500).send({ message: "internal server error.." });
      }
    });
            // GET /medicines by category wise
    app.get("/medicines/category/:categoryName",verifyFbToken,verifyUser, async (req, res) => {
      try {
        const { categoryName } = req.params;
        const result = await medicinesCollection.find({ category: categoryName }).toArray();
        res.send(result);
      } catch (error) {
        res.status(500).json({ message: "Failed to fetch medicines" });
      }
    });
                // discounted medicine on home page
    app.get('/medicines/discounted', async (req, res) => {
      const discounted = await medicinesCollection.find({ discount: { $gt: 0 } }).toArray();
      res.send(discounted);
    });
              // post carts
    app.post("/carts",verifyFbToken,verifyUser, async(req, res) => {
      try {
        const { userEmail, medicineId,medicineName,quantity } = req.body;

        if (!userEmail || !medicineId || !medicineName) {
          return res.status(400).json({ message: "Missing userEmail or medicineId" });
        }

        const exists = await cartsCollection.findOne({
          userEmail,
          medicineId: new ObjectId(medicineId),
          medicineName 
        });

        if (exists) {
          return res.json({ exists: true });
        }

        const result = await cartsCollection.insertOne({
          userEmail,
          medicineId: new ObjectId(medicineId),
          medicineName, quantity,
          addedAt: new Date(),
        });

        res.status(201).send(result);
      } catch (error) {
        console.error("Error adding to cart:", error);
        res.status(500).json({ message: "Internal Server Error" });
      }
    });
          //carts er medicineId er sathe mil kore meidicine collection theke data antechi abong carts e dhukacchi
    app.get("/carts",verifyFbToken,verifyUserEmail,verifyUser, async (req, res) => {
      try {
        const { userEmail } = req.query;
        if (!userEmail) {
          return res.status(400).json({ message: "Missing userEmail" });
        }

        const pipeline = [
          { $match: { userEmail } },
          {
            $lookup: {
              from: "medicines",
              localField: "medicineId",
              foreignField: "_id",
              as: "medicine",
            },
          },
              // carts e dhukanor jonno
          { $unwind: "$medicine" }, // Flatten the array
        ];

        const result = await cartsCollection.aggregate(pipeline).toArray();
        res.send(result);
      } catch (error) {
        console.error("Error fetching cart:", error);
        res.status(500).json({ message: "Internal Server Error" });
      }
    });
    // PATCH /carts/:id/quantity?delta=1 or delta=-1
    app.patch("/carts/:id/quantity",verifyFbToken,verifyUser, async (req, res) => {
      const id = req.params.id;
      const delta = parseInt(req.query.delta);
      try {
        const cartItem = await cartsCollection.findOne({ _id: new ObjectId(id) });

        if (!cartItem) {
          return res.status(404).json({ message: "Cart item not found" });
        }

        const newQuantity = cartItem.quantity + delta;
        if (newQuantity < 1) {
          return res.status(400).json({ message: "Quantity cannot be less than 1" });
        }
        const result = await cartsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $inc: { quantity: delta } }
        );

        res.json({ modifiedCount: result.modifiedCount });
      } catch (err) {
        res.status(500).json({ message: "Failed to update quantity", error: err.message });
      }
    });
    app.delete("/carts/:id",verifyFbToken,verifyUser, async (req, res) => {
      const id = req.params.id;
      const result = await cartsCollection.deleteOne({ _id: new ObjectId(id) });
      res.json(result);
    });
            // "/carts/clear likhte hole app.delete(") er age likhbe hbe
    app.delete("/carts/all/clear", verifyFbToken,verifyUser,verifyUserEmail, async (req, res) => {
      const { userEmail } = req.query;
      if (!userEmail) return res.status(400).json({ message: "userEmail required" });

      const result = await cartsCollection.deleteMany({ userEmail });
      res.json(result);
    });
    app.post("/orders",verifyFbToken,verifyUser, async (req, res) => {
      try {
        const order = req.body;
        const result = await ordersCollection.insertOne(order);
        res.status(201).send(result)
      } catch (error) {
        console.error("Error placing order:", error);
        res.status(500).json({ message: "Internal Server Error" });
      }
    });
                  // GET /api/orders?userEmail=ratul@gmail.com
    app.get("/orders", verifyFbToken,verifyUserEmail,verifyUser, async (req, res) => {
      const { userEmail } = req.query;
      if (!userEmail) return res.status(400).send({ message: "userEmail required" });
      const orders = await ordersCollection
        .find({ userEmail })
        .sort({ createdAt: -1 })
        .toArray();

      res.send(orders);
    });
            // for user to get invoice
    app.get("/orders/:id",verifyFbToken,verifyUser, async (req, res) => {
      try {
        const id = req.params.id;
        const order = await ordersCollection.findOne({
          _id: new ObjectId(id),
        });

        if (!order) {
          return res.status(404).json({ error: "order not found" });
        }

        res.json(order);
      } catch (error) {
        console.error("Error fetching order by ID:", error);
        res.status(500).json({ error: "Internal Server Error" });
      }
    });
                // admin payment accept korle pending theke paid hoye jabe
    app.patch('/orders/:id/accept-payment',verifyFbToken, verifyAdmin, async (req, res) => {
      const orderId = new ObjectId(req.params.id);
      
      const result = await ordersCollection.updateOne(
        { _id: orderId },
        {
          $set: {
            paymentStatus: "paid",
            paymentAcceptedAtTime: new Date(),
          }
        }
      );
      res.send(result);
    });

    app.post("/payments",verifyFbToken, verifyUser, async (req, res) => {
      try {
        const { orderId, amount,userEmail, paymentMethod, transactionId } = req.body;
        // console.log(req.body);
        const paidAtTime = new Date();
        // 1. Update order: mark as paid and set paidAtTime
        const updateResult = await ordersCollection.updateOne(
          { _id: new ObjectId(orderId) },
          {
            $set: {
              paymentStatus: "pending",
              paidAtTime,
            },
          }
        );

        if (updateResult.modifiedCount === 0) {
          return res
            .status(404)
            .json({ error: "Parcel not found or already paid" });
        }

        // 2. Insert into payment history
        const paymentDoc = {
          orderId: new ObjectId(orderId),
          amount,
          userEmail,
          paymentMethod,
          transactionId,
          paidAtTimeString: paidAtTime.toISOString(),
          paidAtTime, // store the same value for consistency
        };
        const result = await paymentsCollection.insertOne(paymentDoc);
        res.status(200).send({
          message: "Payment recorded, parcel updated",
          insertedId: result.insertedId,
        });
      } catch (error) {
        console.error("Payment processing error:", error);
        res.status(500).json({ error: "Internal Server Error" });
      }
    });
                // get adminPaymentManagement
    app.get('/payments/all',verifyFbToken,verifyAdmin, async (req, res) => {
    const payments = await paymentsCollection.aggregate([
      {
        $lookup: {
          from: 'orders',
          localField: 'orderId',
          foreignField: '_id',
          as: 'orderInfo'
        }
      },
      {
        $unwind: "$orderInfo"
      }
    ]).toArray();
    console.log(payments)
    res.send(payments);
    });
              // get seller payment -history
    app.get('/seller/paymentHistory',verifyFbToken,verifySellerEmail,verifySeller, async (req, res) => {
      const sellerEmail = req.query.sellerEmail;

      // First, get all medicines by this seller
      const medicines = await medicinesCollection.find({ sellerEmail }).toArray();
      const medicineIdSet = medicines.map(m => m._id.toString());

      // Then, aggregate orders where any item has medicineId matching seller's medicines
      const orders = await ordersCollection.find().toArray();

      // Flatten relevant items
      const history = [];
      for (const order of orders) {
        for (const item of order.items) {
          if (medicineIdSet.includes(item.medicineId.toString())) {
            history.push({
              _id: `${order._id}-${item.medicineId}`,
              medicineName: item.name,
              buyerEmail: order.userEmail,
              quantity: item.quantity,
              price: item.price,
              discount: item.discount,
              paymentStatus: order.paymentStatus,
              orderDate: order.createdAt
            });
          }
        }
      }

      res.send(history);
    });
                //sales report for admin
    app.get('/sales/report',verifyFbToken,verifyAdmin, async (req, res) => {
      const { startDate, endDate } = req.query;

      const query = {
        paymentStatus: 'paid'
      };

      if (startDate && endDate) {
        query.paymentAcceptedAtTime = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      const orders = await ordersCollection.find(query).toArray();
      // Flatten items and attach seller info
      const salesData = [];

      for (const order of orders) {
        for (const item of order.items) {
          const medicine = await medicinesCollection.findOne({ _id: new ObjectId(item.medicineId) });

          if (medicine) {
            salesData.push({
              medicineName: item.name,
              sellerEmail: medicine.sellerEmail,
              buyerEmail: order.userEmail,
              quantity: item.quantity,
              price: item.price,
              totalPrice: item.price * item.quantity,
              paymentStatus: order.paymentStatus,
              paymentAcceptedAtTime: order.paymentAcceptedAtTime
            });
          }
        }
      }
  res.send(salesData);
    });
                // get users payment history
    app.get('/payments/doneBy/user',verifyFbToken,verifyEmail,verifyUser, async (req, res) => {
      const userEmail = req.query.email;
      if (!userEmail) {
        return res.status(400).send({ message: "User email is required" });
      }

      const payments = await paymentsCollection
        .find({ userEmail })
        .sort({ paidAtTime: -1 }) // latest first
        .toArray();

      res.send(payments);
    });
                // order gular payment er ki obostha, for user invoice
    app.get("/payments/:orderId",verifyFbToken, verifyUser, async (req, res) => {
      const orderId = req.params.orderId;
      const payment = await paymentsCollection.findOne({
        orderId: new ObjectId(orderId),
      });
      res.send(payment);
    });
    app.post("/create-payment-intent", async (req, res) => {
      try {
        const { amountInCents, orderId} = req.body;
                  // server theke jehetu stripe check korbo tai ekhane strip install korte hbe
        const paymentIntent = await stripe.paymentIntents.create({
          amount: amountInCents, // Amount in cents
          currency: "usd",
          payment_method_types: ["card"],
        });
       
        res.json({ clientSecret: paymentIntent.client_secret });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });
          // Assuming db is your connected MongoDB client database
    app.post('/advertisements',verifyFbToken,verifySeller, async (req, res) => {
      try {
        const adData = req.body;
        const result = await advertisementsCollection.insertOne(adData);
        res.status(201).send(result);
      } catch (error) {
        console.error('Failed to add advertisement', error);
        res.status(500).send({ message: 'Failed to add advertisement' });
      }
    });
            // advertisements
    app.get("/advertisements",verifyFbToken,verifySellerAdmin, async (req, res) => {
      const sellerEmail = req.query.sellerEmail;
      const query = sellerEmail ? { sellerEmail } : {};
      
      const result = await advertisementsCollection.find(query).toArray();
      res.send(result);
    });
              // to show slider section in home page
    app.get('/advertisements/homePage', async (req, res) => {
      const status = req.query.status;
      const query = status ? { addStatus: status } : {};
      const ads = await advertisementsCollection.find(query).toArray();
      res.send(ads);
    });
            // admin will approve
    app.patch('/advertisements/:id/status',verifyFbToken,verifyAdmin, async (req, res) => {
      const id = req.params.id;
      const newStatus = req.body.newStatus;

      const result = await advertisementsCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: { addStatus: newStatus } }
      );

      res.send(result);
    });
              //admin home page--- sales report
    app.get('/admin/sales-stats',verifyFbToken,verifyAdmin, async (req, res) => {
      try {
        const orders = await ordersCollection.find().toArray();

        let totalRevenue = 0;
        let totalPaid = 0;
        let totalPending = 0;

        orders.forEach(order => {
          totalRevenue += order.totalAmount;
          if (order.paymentStatus === 'paid') {
            totalPaid += order.totalAmount;
          } else {
            totalPending += order.totalAmount;
          }
        });

        res.send({
          totalRevenue,
          totalPaid,
          totalPending
        });
      } catch (err) {
        res.status(500).send({ message: "Failed to compute sales stats" });
      }
    });
              // seller home page --- sales report
    app.get('/seller/sales-stats',verifyFbToken,verifySellerEmail,verifySeller, async (req, res) => {
      const sellerEmail = req.query.sellerEmail;
      if (!sellerEmail) {
        return res.status(400).send({ message: 'Seller email is required' });
      }
      const medicines = await medicinesCollection.find({ sellerEmail }).toArray();
      const medicineIds = medicines.map(med => med._id.toString());

      const orders = await ordersCollection.find().toArray();

      let totalRevenue = 0;
      let totalPaid = 0;
      let totalPending = 0;

      orders.forEach(order => {
        order.items.forEach(item => {
          if (medicineIds.includes(item.medicineId)) {
            const itemTotal = (item.price - (item.price * item.discount) / 100) * item.quantity;
            totalRevenue += itemTotal;
            if (order.paymentStatus === 'paid') {
              totalPaid += itemTotal;
            } else {
              totalPending += itemTotal;
            }
          }
        });
      });

    res.send({ totalRevenue, totalPaid, totalPending });
    });

    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {

    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  // server e show kore
  res.send("Medicine selling server is running");
});

app.listen(port, () => {
  // cmd te show kore
  console.log("Medicine Selling server is running on port:", port);
});
