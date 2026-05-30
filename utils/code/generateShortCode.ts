import { customAlphabet } from "nanoid"

const getShortCode = (): string => {
    const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz" // 62 characters from 0-9, A-Z, and a-z
    const length = 6 // Desired length of the short code
    const nanoid = customAlphabet(alphabet, length)

    try {
        return nanoid() // Return the short code
    }
    catch (error) {
        console.error("Error generating short code:", error)
        throw error
    }
}

export default getShortCode
