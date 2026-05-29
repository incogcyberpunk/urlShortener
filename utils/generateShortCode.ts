import { customAlphabet } from "nanoid"

const getShortCode = (): string => {
    const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz" // 62 characters from 0-9, A-Z, and a-z
    const length = 6 // Desired length of the short code
    const nanoid = customAlphabet(alphabet, length)

    return nanoid() // Return the short code
}

export default getShortCode
