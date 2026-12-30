require('dotenv').config({ override: true });
const sql = require('mssql/msnodesqlv8');

const driver = process.env.DB_DRIVER || 'ODBC Driver 18 for SQL Server';
const server = process.env.DB_SERVER;
const dbName = process.env.DB_NAME;

if (!server || !dbName) {
  console.error('DB_SERVER and DB_NAME must be set in .env');
  process.exit(1);
}

const safeDbName = dbName.replace(/]/g, ']]');

function makePool(database) {
  return new sql.ConnectionPool({
    connectionString:
      `Driver={${driver}};Server=${server};Database=${database};` +
      `Trusted_Connection=Yes;Encrypt=No;TrustServerCertificate=Yes;`,
  });
}

async function migrate() {
  const masterPool = await makePool('master').connect();
  await masterPool
    .request()
    .query(`IF DB_ID(N'${dbName.replace(/'/g, "''")}') IS NULL CREATE DATABASE [${safeDbName}];`);
  await masterPool.close();
  console.log(`Database ready: ${dbName}`);

  const pool = await makePool(dbName).connect();

  const schemaStatements = [
    `IF OBJECT_ID('dbo.Roles', 'U') IS NULL
     CREATE TABLE dbo.Roles (
       RoleId INT IDENTITY(1,1) PRIMARY KEY,
       RoleName NVARCHAR(50) NOT NULL UNIQUE
     );`,

    `IF OBJECT_ID('dbo.ProgramTypes', 'U') IS NULL
     CREATE TABLE dbo.ProgramTypes (
       ProgramTypeId INT IDENTITY(1,1) PRIMARY KEY,
       Name NVARCHAR(100) NOT NULL UNIQUE
     );`,

    `IF OBJECT_ID('dbo.Programs', 'U') IS NULL
     CREATE TABLE dbo.Programs (
       ProgramId INT IDENTITY(1,1) PRIMARY KEY,
       ProgramTypeId INT NOT NULL FOREIGN KEY REFERENCES dbo.ProgramTypes(ProgramTypeId),
       Name NVARCHAR(150) NOT NULL,
       DurationMonths INT NOT NULL DEFAULT 36,
       IsActive BIT NOT NULL DEFAULT 1,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UNIQUE (ProgramTypeId, Name)
     );`,

    `IF OBJECT_ID('dbo.Specializations', 'U') IS NULL
     CREATE TABLE dbo.Specializations (
       SpecializationId INT IDENTITY(1,1) PRIMARY KEY,
       ProgramId INT NOT NULL FOREIGN KEY REFERENCES dbo.Programs(ProgramId),
       Name NVARCHAR(150) NOT NULL,
       IsActive BIT NOT NULL DEFAULT 1,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UNIQUE (ProgramId, Name)
     );`,

    `IF OBJECT_ID('dbo.Users', 'U') IS NULL
     CREATE TABLE dbo.Users (
       UserId INT IDENTITY(1,1) PRIMARY KEY,
       RoleId INT NOT NULL FOREIGN KEY REFERENCES dbo.Roles(RoleId),
       Email NVARCHAR(150) NOT NULL UNIQUE,
       Mobile VARCHAR(15) NOT NULL,
       PasswordHash NVARCHAR(255) NOT NULL,
       IsEmailVerified BIT NOT NULL DEFAULT 0,
       IsActive BIT NOT NULL DEFAULT 1,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
     );`,

    `IF OBJECT_ID('dbo.Students', 'U') IS NULL
     CREATE TABLE dbo.Students (
       StudentId INT IDENTITY(1,1) PRIMARY KEY,
       UserId INT NOT NULL UNIQUE FOREIGN KEY REFERENCES dbo.Users(UserId),
       CandidateName NVARCHAR(150) NOT NULL,
       ProgramId INT NOT NULL FOREIGN KEY REFERENCES dbo.Programs(ProgramId),
       SpecializationId INT NULL FOREIGN KEY REFERENCES dbo.Specializations(SpecializationId),
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
     );`,

    `IF OBJECT_ID('dbo.OTPVerification', 'U') IS NULL
     CREATE TABLE dbo.OTPVerification (
       OtpId BIGINT IDENTITY(1,1) PRIMARY KEY,
       Email NVARCHAR(150) NOT NULL,
       OtpHash CHAR(64) NOT NULL,
       Purpose VARCHAR(20) NOT NULL,
       ExpiresAt DATETIME2 NOT NULL,
       Attempts INT NOT NULL DEFAULT 0,
       IsVerified BIT NOT NULL DEFAULT 0,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
     );`,

    `IF OBJECT_ID('dbo.RefreshTokens', 'U') IS NULL
     CREATE TABLE dbo.RefreshTokens (
       TokenId BIGINT IDENTITY(1,1) PRIMARY KEY,
       UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
       TokenHash CHAR(64) NOT NULL UNIQUE,
       ExpiresAt DATETIME2 NOT NULL,
       RevokedAt DATETIME2 NULL,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
     );`,

    `IF OBJECT_ID('dbo.AdmissionSessions', 'U') IS NULL
     CREATE TABLE dbo.AdmissionSessions (
       SessionId INT IDENTITY(1,1) PRIMARY KEY,
       Name VARCHAR(50) NOT NULL UNIQUE,
       IsActive BIT NOT NULL DEFAULT 1,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
     );`,

    `IF OBJECT_ID('dbo.AdmissionApplications', 'U') IS NULL
     CREATE TABLE dbo.AdmissionApplications (
       ApplicationId INT IDENTITY(1,1) PRIMARY KEY,
       StudentId INT NOT NULL FOREIGN KEY REFERENCES dbo.Students(StudentId),
       SessionId INT NOT NULL FOREIGN KEY REFERENCES dbo.AdmissionSessions(SessionId),
       ProgramId INT NOT NULL FOREIGN KEY REFERENCES dbo.Programs(ProgramId),
       SpecializationId INT NULL FOREIGN KEY REFERENCES dbo.Specializations(SpecializationId),
       ApplicationNo VARCHAR(50) NULL UNIQUE,
       Status VARCHAR(30) NOT NULL DEFAULT 'Draft',
       SubmittedAt DATETIME2 NULL,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UNIQUE (StudentId, SessionId)
     );`,

    `IF OBJECT_ID('dbo.StudentPersonalDetails', 'U') IS NULL
     CREATE TABLE dbo.StudentPersonalDetails (
       StudentId INT PRIMARY KEY FOREIGN KEY REFERENCES dbo.Students(StudentId),
       FirstName NVARCHAR(100) NOT NULL,
       MiddleName NVARCHAR(100) NULL,
       LastName NVARCHAR(100) NULL,
       DateOfBirth DATE NOT NULL,
       Gender VARCHAR(20) NOT NULL,
       Category VARCHAR(20) NOT NULL,
       Religion NVARCHAR(50) NULL,
       Nationality NVARCHAR(50) NOT NULL,
       BloodGroup VARCHAR(10) NULL,
       AadhaarNo CHAR(12) NULL,
       FatherName NVARCHAR(150) NOT NULL,
       FatherMobile VARCHAR(15) NOT NULL,
       MotherName NVARCHAR(150) NOT NULL,
       MotherMobile VARCHAR(15) NOT NULL,
       AddressLine NVARCHAR(300) NOT NULL,
       Country NVARCHAR(100) NOT NULL DEFAULT 'India',
       City NVARCHAR(100) NOT NULL,
       State NVARCHAR(100) NOT NULL,
       Pincode VARCHAR(12) NOT NULL,
       IsPermanentSame BIT NOT NULL DEFAULT 1,
       PermanentAddress NVARCHAR(400) NULL,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
     );`,

    `IF OBJECT_ID('dbo.StudentEducation', 'U') IS NULL
     CREATE TABLE dbo.StudentEducation (
       EduId INT IDENTITY(1,1) PRIMARY KEY,
       StudentId INT NOT NULL FOREIGN KEY REFERENCES dbo.Students(StudentId),
       EduLevel VARCHAR(20) NOT NULL,
       BoardOrUniversity NVARCHAR(150) NOT NULL,
       Institute NVARCHAR(200) NOT NULL,
       StreamOrBranch NVARCHAR(150) NULL,
       RollNo NVARCHAR(100) NULL,
       PassingYear SMALLINT NOT NULL,
       Percentage DECIMAL(5,2) NOT NULL,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UNIQUE (StudentId, EduLevel)
     );`,

    `IF OBJECT_ID('dbo.DocumentTypes', 'U') IS NULL
     CREATE TABLE dbo.DocumentTypes (
       DocType VARCHAR(20) PRIMARY KEY,
       Label NVARCHAR(150) NOT NULL,
       RequiredWhen VARCHAR(20) NOT NULL,
       AllowPdf BIT NOT NULL DEFAULT 1,
       SortOrder INT NOT NULL DEFAULT 0,
       IsActive BIT NOT NULL DEFAULT 1
     );`,

    `IF OBJECT_ID('dbo.StudentDocuments', 'U') IS NULL
     CREATE TABLE dbo.StudentDocuments (
       DocumentId INT IDENTITY(1,1) PRIMARY KEY,
       StudentId INT NOT NULL FOREIGN KEY REFERENCES dbo.Students(StudentId),
       DocType VARCHAR(20) NOT NULL,
       StoredName VARCHAR(255) NOT NULL,
       OriginalName NVARCHAR(255) NOT NULL,
       MimeType VARCHAR(100) NOT NULL,
       SizeBytes INT NOT NULL,
       UploadedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
       UNIQUE (StudentId, DocType)
     );`,

    `IF OBJECT_ID('dbo.FeeStructure', 'U') IS NULL
     CREATE TABLE dbo.FeeStructure (
       FeeStructureId INT IDENTITY(1,1) PRIMARY KEY,
       ProgramId INT NOT NULL FOREIGN KEY REFERENCES dbo.Programs(ProgramId),
       SessionId INT NOT NULL FOREIGN KEY REFERENCES dbo.AdmissionSessions(SessionId),
       FeeHead NVARCHAR(150) NOT NULL,
       Amount DECIMAL(10,2) NOT NULL,
       IsPayableNow BIT NOT NULL DEFAULT 0,
       SortOrder INT NOT NULL DEFAULT 0
     );`,

    `IF OBJECT_ID('dbo.Payments', 'U') IS NULL
     CREATE TABLE dbo.Payments (
       PaymentId INT IDENTITY(1,1) PRIMARY KEY,
       ApplicationId INT NOT NULL FOREIGN KEY REFERENCES dbo.AdmissionApplications(ApplicationId),
       Amount DECIMAL(10,2) NOT NULL,
       Status VARCHAR(20) NOT NULL,
       Method VARCHAR(30) NOT NULL,
       TransactionRef VARCHAR(100) NULL,
       Receipt VARCHAR(100) NULL,
       GatewayOrderId VARCHAR(100) NULL,
       GatewayPaymentId VARCHAR(100) NULL,
       PaidAt DATETIME2 NULL,
       CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
     );`,
  ];

  for (const stmt of schemaStatements) {
    await pool.request().query(stmt);
  }
  console.log('All 16 tables verified/created.');

  const seedStatements = [
    `IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE RoleName = 'Student') INSERT INTO dbo.Roles (RoleName) VALUES ('Student');
     IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE RoleName = 'Admin') INSERT INTO dbo.Roles (RoleName) VALUES ('Admin');
     IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE RoleName = 'SuperAdmin') INSERT INTO dbo.Roles (RoleName) VALUES ('SuperAdmin');`,

    `IF NOT EXISTS (SELECT 1 FROM dbo.ProgramTypes WHERE Name = 'Undergraduate') INSERT INTO dbo.ProgramTypes (Name) VALUES ('Undergraduate');
     IF NOT EXISTS (SELECT 1 FROM dbo.ProgramTypes WHERE Name = 'Postgraduate') INSERT INTO dbo.ProgramTypes (Name) VALUES ('Postgraduate');
     IF NOT EXISTS (SELECT 1 FROM dbo.ProgramTypes WHERE Name = 'Diploma') INSERT INTO dbo.ProgramTypes (Name) VALUES ('Diploma');`,

    `DECLARE @ug INT = (SELECT ProgramTypeId FROM dbo.ProgramTypes WHERE Name = 'Undergraduate');
     DECLARE @pg INT = (SELECT ProgramTypeId FROM dbo.ProgramTypes WHERE Name = 'Postgraduate');
     DECLARE @dp INT = (SELECT ProgramTypeId FROM dbo.ProgramTypes WHERE Name = 'Diploma');
     IF NOT EXISTS (SELECT 1 FROM dbo.Programs WHERE ProgramTypeId = @ug AND Name = 'B.Tech')
       INSERT INTO dbo.Programs (ProgramTypeId, Name, DurationMonths) VALUES (@ug, 'B.Tech', 48);
     IF NOT EXISTS (SELECT 1 FROM dbo.Programs WHERE ProgramTypeId = @ug AND Name = 'BCA')
       INSERT INTO dbo.Programs (ProgramTypeId, Name, DurationMonths) VALUES (@ug, 'BCA', 36);
     IF NOT EXISTS (SELECT 1 FROM dbo.Programs WHERE ProgramTypeId = @pg AND Name = 'M.Tech')
       INSERT INTO dbo.Programs (ProgramTypeId, Name, DurationMonths) VALUES (@pg, 'M.Tech', 24);
     IF NOT EXISTS (SELECT 1 FROM dbo.Programs WHERE ProgramTypeId = @pg AND Name = 'MBA')
       INSERT INTO dbo.Programs (ProgramTypeId, Name, DurationMonths) VALUES (@pg, 'MBA', 24);
     IF NOT EXISTS (SELECT 1 FROM dbo.Programs WHERE ProgramTypeId = @dp AND Name = 'Diploma in Engineering')
       INSERT INTO dbo.Programs (ProgramTypeId, Name, DurationMonths) VALUES (@dp, 'Diploma in Engineering', 36);`,

    `DECLARE @btech INT = (SELECT ProgramId FROM dbo.Programs WHERE Name = 'B.Tech');
     DECLARE @mtech INT = (SELECT ProgramId FROM dbo.Programs WHERE Name = 'M.Tech');
     DECLARE @mba INT = (SELECT ProgramId FROM dbo.Programs WHERE Name = 'MBA');
     IF NOT EXISTS (SELECT 1 FROM dbo.Specializations WHERE ProgramId = @btech AND Name = 'Computer Science')
       INSERT INTO dbo.Specializations (ProgramId, Name) VALUES (@btech, 'Computer Science');
     IF NOT EXISTS (SELECT 1 FROM dbo.Specializations WHERE ProgramId = @btech AND Name = 'Mechanical')
       INSERT INTO dbo.Specializations (ProgramId, Name) VALUES (@btech, 'Mechanical');
     IF NOT EXISTS (SELECT 1 FROM dbo.Specializations WHERE ProgramId = @btech AND Name = 'Electronics')
       INSERT INTO dbo.Specializations (ProgramId, Name) VALUES (@btech, 'Electronics');
     IF NOT EXISTS (SELECT 1 FROM dbo.Specializations WHERE ProgramId = @mtech AND Name = 'Data Science')
       INSERT INTO dbo.Specializations (ProgramId, Name) VALUES (@mtech, 'Data Science');
     IF NOT EXISTS (SELECT 1 FROM dbo.Specializations WHERE ProgramId = @mba AND Name = 'Finance')
       INSERT INTO dbo.Specializations (ProgramId, Name) VALUES (@mba, 'Finance');
     IF NOT EXISTS (SELECT 1 FROM dbo.Specializations WHERE ProgramId = @mba AND Name = 'Marketing')
       INSERT INTO dbo.Specializations (ProgramId, Name) VALUES (@mba, 'Marketing');`,

    `IF NOT EXISTS (SELECT 1 FROM dbo.AdmissionSessions WHERE Name = '2026-2027')
       INSERT INTO dbo.AdmissionSessions (Name, IsActive) VALUES ('2026-2027', 1);`,

    `IF NOT EXISTS (SELECT 1 FROM dbo.DocumentTypes WHERE DocType = 'MARKSHEET_10')
       INSERT INTO dbo.DocumentTypes (DocType, Label, RequiredWhen, AllowPdf, SortOrder) VALUES ('MARKSHEET_10', '10th Marksheet', 'ALWAYS', 1, 1);
     IF NOT EXISTS (SELECT 1 FROM dbo.DocumentTypes WHERE DocType = 'MARKSHEET_12')
       INSERT INTO dbo.DocumentTypes (DocType, Label, RequiredWhen, AllowPdf, SortOrder) VALUES ('MARKSHEET_12', '12th Marksheet', 'ALWAYS', 1, 2);
     IF NOT EXISTS (SELECT 1 FROM dbo.DocumentTypes WHERE DocType = 'DIPLOMA_CERT')
       INSERT INTO dbo.DocumentTypes (DocType, Label, RequiredWhen, AllowPdf, SortOrder) VALUES ('DIPLOMA_CERT', 'Diploma Certificate', 'DIPLOMA', 1, 3);
     IF NOT EXISTS (SELECT 1 FROM dbo.DocumentTypes WHERE DocType = 'AADHAAR')
       INSERT INTO dbo.DocumentTypes (DocType, Label, RequiredWhen, AllowPdf, SortOrder) VALUES ('AADHAAR', 'Aadhaar Card', 'ALWAYS', 1, 4);
     IF NOT EXISTS (SELECT 1 FROM dbo.DocumentTypes WHERE DocType = 'CATEGORY_CERT')
       INSERT INTO dbo.DocumentTypes (DocType, Label, RequiredWhen, AllowPdf, SortOrder) VALUES ('CATEGORY_CERT', 'Category Certificate', 'CATEGORY', 1, 5);`,

    `DECLARE @sid INT = (SELECT TOP 1 SessionId FROM dbo.AdmissionSessions WHERE Name = '2026-2027');
     INSERT INTO dbo.FeeStructure (ProgramId, SessionId, FeeHead, Amount, IsPayableNow, SortOrder)
     SELECT p.ProgramId, @sid, 'Application Fee', 1000.00, 1, 1
     FROM dbo.Programs p
     WHERE NOT EXISTS (
       SELECT 1 FROM dbo.FeeStructure f WHERE f.ProgramId = p.ProgramId AND f.SessionId = @sid AND f.FeeHead = 'Application Fee'
     );
     INSERT INTO dbo.FeeStructure (ProgramId, SessionId, FeeHead, Amount, IsPayableNow, SortOrder)
     SELECT p.ProgramId, @sid, 'Tuition Fee (First Semester)',
       CASE p.Name
         WHEN 'B.Tech' THEN 45000.00
         WHEN 'BCA' THEN 25000.00
         WHEN 'M.Tech' THEN 40000.00
         WHEN 'MBA' THEN 55000.00
         ELSE 20000.00
       END,
       0, 2
     FROM dbo.Programs p
     WHERE NOT EXISTS (
       SELECT 1 FROM dbo.FeeStructure f WHERE f.ProgramId = p.ProgramId AND f.SessionId = @sid AND f.FeeHead = 'Tuition Fee (First Semester)'
     );`,
  ];

  for (const stmt of seedStatements) {
    await pool.request().query(stmt);
  }
  console.log('Seed data verified/inserted.');

  const tables = await pool
    .request()
    .query(`SELECT name FROM sys.tables ORDER BY name`);
  console.log('Tables:', tables.recordset.map((t) => t.name).join(', '));

  await pool.close();
}

migrate().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
