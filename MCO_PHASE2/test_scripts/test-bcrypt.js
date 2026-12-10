const bcrypt = require("bcrypt");

async function testBcrypt() {
    const password = "TestPassword123!";
    const saltRounds = 12;

    // Hash the password
    const hashedPassword = await bcrypt.hash(
        password,
        saltRounds
    );

    // Verify the correct password
    const validPassword = await bcrypt.compare(
        password,
        hashedPassword
    );

    // Verify an incorrect password
    const invalidPassword = await bcrypt.compare(
        "WrongPassword123!",
        hashedPassword
    );

    console.log("Original password:", password);
    console.log("Hashed password:", hashedPassword);
    console.log("Correct password:", validPassword);
    console.log("Incorrect password:", invalidPassword);
    console.log("Salt rounds:", bcrypt.getRounds(hashedPassword));
}

testBcrypt().catch(console.error);