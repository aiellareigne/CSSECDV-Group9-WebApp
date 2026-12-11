const bcrypt = require("bcrypt");

const SALT_ROUNDS = 12;

// VALIDATE SECURITY QUESTION
const validateSecurityQuestion = (question) => {
    return (
        typeof question === "string" &&
        question.trim().length >= 10 &&
        question.length <= 150
    );
};

// VALIDATE SECURITY ANSWER
const validateSecurityAnswer = (answer) => {
    return (
        typeof answer === "string" &&
        Buffer.byteLength(answer, "utf8") <= 72
    );
};

// HASH SECURITY ANSWER
const hashSecurityAnswer = async (answer) => {

    if (!validateSecurityAnswer(answer)) {
        throw new Error("Invalid security answer.");
    }

    return bcrypt.hash(answer, SALT_ROUNDS);
};

// VERIFY SECURTY ANSWER
const verifySecurityAnswer = async (
    answer,
    answerHash
) => {

    if (
        !validateSecurityAnswer(answer) ||
        typeof answerHash !== "string"
    ) {
        return false;
    }

    return bcrypt.compare(answer, answerHash);
};

module.exports = {
    validateSecurityQuestion,
    validateSecurityAnswer,
    hashSecurityAnswer,
    verifySecurityAnswer
};