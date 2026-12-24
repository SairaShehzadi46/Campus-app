
const cors = require("cors");
const express = require("express");
const sql = require("mssql");
const multer = require("multer");
const crypto = require("crypto");

const { CosmosClient } = require("@azure/cosmos");
const { BlobServiceClient } = require("@azure/storage-blob");
const { DefaultAzureCredential } = require("@azure/identity");

const app = express();

// CORS: Allow requests from Azure Static Web Apps
app.use(cors({
  origin: [
    "https://polite-meadow-033e1af0f.8.azurestaticapps.net"
  ],
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"]
}));

app.use(express.json());

// File upload configuration
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

// Application Insights
if (process.env.APPLICATIONINSIGHTS_CONNECTION_STRING) {
  require("applicationinsights")
    .setup()
    .start();
}

// Cosmos DB connection
const cosmosClient = new CosmosClient(
  process.env.COSMOS_CONN
);

const activity = cosmosClient
  .database("campus")
  .container("activity");

// Blob Storage using Managed Identity
const credential = new DefaultAzureCredential();

const blobService = new BlobServiceClient(
  `https://${process.env.STORAGE_ACCOUNT}.blob.core.windows.net`,
  credential
);

const uploads = blobService.getContainerClient("uploads");

// SQL connection
let pool;

async function getDb() {
  if (!pool) {
    pool = await sql.connect(process.env.SQL_CONN);
  }

  return pool;
}

// Health check
app.get("/health", (req, res) => {
  res.status(200).send("ok");
});

// Register student
app.post("/api/students", async (req, res, next) => {
  try {
    const { name, email } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({
        error: "Name and email are required"
      });
    }

    const db = await getDb();

    const result = await db.request()
      .input("n", sql.NVarChar(100), name.trim())
      .input("e", sql.NVarChar(255), email.trim())
      .query(`
        INSERT INTO Students (Name, Email)
        OUTPUT INSERTED.Id, INSERTED.Name,
               INSERTED.Email, INSERTED.CreatedAt
        VALUES (@n, @e)
      `);

    await activity.items.create({
      id: crypto.randomUUID(),
      studentId: email.trim(),
      type: "registered",
      at: new Date().toISOString()
    });

    res.status(201).json({
      ok: true,
      student: result.recordset[0]
    });

  } catch (error) {
    next(error);
  }
});

// List students
app.get("/api/students", async (req, res, next) => {
  try {
    const db = await getDb();

    const result = await db.request().query(`
      SELECT Id, Name, Email, CreatedAt
      FROM Students
      ORDER BY Id DESC
    `);

    res.json(result.recordset);

  } catch (error) {
    next(error);
  }
});

// Read student activity
app.get("/api/activity/:email", async (req, res, next) => {
  try {
    const email = req.params.email;

    const { resources } = await activity.items.query(
      {
        query: `
          SELECT * FROM c
          WHERE c.studentId = @studentId
        `,
        parameters: [
          {
            name: "@studentId",
            value: email
          }
        ]
      },
      {
        partitionKey: email
      }
    ).fetchAll();

    res.json(resources);

  } catch (error) {
    next(error);
  }
});

// Upload assignment to private Blob Storage
app.post(
  "/api/upload",
  upload.single("file"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: "Please upload a file"
        });
      }

      const safeName =
        `${crypto.randomUUID()}-${req.file.originalname
          .replace(/[^a-zA-Z0-9._-]/g, "_")}`;

      const blob = uploads.getBlockBlobClient(safeName);

      await blob.uploadData(req.file.buffer, {
        blobHTTPHeaders: {
          blobContentType: req.file.mimetype
        }
      });

      res.status(201).json({
        ok: true,
        fileName: safeName
      });

    } catch (error) {
      next(error);
    }
  }
);

// Central error handler
app.use((error, req, res, next) => {
  console.error("Application error:", error.message);

  res.status(500).json({
    error: "Internal server error"
  });
});

// Start server
const PORT = process.env.PORT || 8080;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`CampusConnect API running on port ${PORT}`);
});
