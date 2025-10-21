# String Analyzer Service

This is a RESTful API service built for the **Backend Wizards - Stage 1 Task**. It analyzes input strings, computes various properties, stores them, and provides endpoints to retrieve, filter, and delete them. It also includes a natural language query endpoint.

This implementation is built with **Node.js** and **Express**, using in-memory storage.

-----

## Features

Analyzes and stores the following properties for any given string:

  * **`length`**: Total character count.
  * **`is_palindrome`**: A boolean indicating if the string reads the same forwards and backwards (case-insensitive, ignores spaces).
  * **`unique_characters`**: The count of distinct characters in the string.
  * **`word_count`**: The number of words (separated by whitespace).
  * **`sha256_hash`**: The SHA-256 hash of the string, used as a unique ID.
  * **`character_frequency_map`**: An object/dictionary mapping each character to its occurrence count.

-----

## Tech Stack

  * **Node.js**: JavaScript runtime environment.
  * **Express**: Web framework for Node.js.
  * **Helmet**: Provides security-related HTTP headers.
  * **CORS**: Enables Cross-Origin Resource Sharing.

-----

## Setup and Installation

1.  **Clone the repository:**

    ```bash
    git clone https://github.com/Olaoluwa99/string-analyzer-service.git
    cd string-analyzer-service
    ```

2.  **Install dependencies:**
    You will need [Node.js](https://nodejs.org/) and npm installed.

    ```bash
    npm install
    ```

-----

## Running the Application

1.  Make sure your `package.json` file has a `start` script pointing to your main server file (e.g., `index.js`).

    **`package.json`**

    ```json
    {
      "scripts": {
        "start": "node index.js"
      }
    }
    ```

2.  Run the server:

    ```bash
    npm start
    ```

The server will be running at `http://localhost:3000`.

-----

## API Endpoints 🚀

The base URL is `http://localhost:3000`.

### 1\. Create / Analyze String

Analyzes a new string, computes its properties, and stores it.

  * **Endpoint:** `POST /strings`
  * **Content-Type:** `application/json`
  * **Request Body:**
    ```json
    {
      "value": "A man, a plan, a canal: Panama"
    }
    ```
  * **Success Response (201 Created):**
    ```json
    {
      "id": "f2905953b6a9e40f6661d90c5e937d36324d869f0301e74a8fab0381e6c0c2d3",
      "value": "A man, a plan, a canal: Panama",
      "properties": {
        "length": 30,
        "is_palindrome": true,
        "unique_characters": 11,
        "word_count": 7,
        "sha256_hash": "f2905953b6a9e40f6661d90c5e937d36324d869f0301e74a8fab0381e6c0c2d3",
        "character_frequency_map": {
          "A": 1,
          " ": 6,
          "m": 1,
          "a": 5,
          "n": 3,
          ",": 2,
          "p": 2,
          "l": 2,
          "c": 2,
          ":": 1,
          "P": 1
        }
      },
      "created_at": "2025-10-21T05:30:00.000Z"
    }
    ```
  * **Error Responses:**
      * `400 Bad Request`: Missing `"value"` field.
      * `409 Conflict`: String already exists in the system.
      * `422 Unprocessable Entity`: `"value"` is not a string.

### 2\. Get Specific String

Retrieves the analysis data for a single, specific string.

  * **Endpoint:** `GET /strings/{string_value}`
      * *Note: The `string_value` must be URL-encoded if it contains special characters.*
  * **Example:** `GET /strings/Hello%20World`
  * **Success Response (200 OK):**
    ```json
    {
      "id": "sha256_hash...",
      "value": "Hello World",
      "properties": { ... },
      "created_at": "..."
    }
    ```
  * **Error Responses:**
      * `404 Not Found`: String does not exist in the system.

### 3\. Get All Strings with Filtering

Retrieves a list of all analyzed strings, with optional query parameters for filtering.

  * **Endpoint:** `GET /strings`
  * **Query Parameters (Optional):**
      * `is_palindrome` (boolean): `true` or `false`
      * `min_length` (integer): Minimum string length
      * `max_length` (integer): Maximum string length
      * `word_count` (integer): Exact word count
      * `contains_character` (string): A single character to search for
  * **Example:** `GET /strings?is_palindrome=true&min_length=5`
  * **Success Response (200 OK):**
    ```json
    {
      "data": [
        {
          "id": "hash1",
          "value": "Racecar",
          "properties": { ... },
          "created_at": "..."
        },
        {
          "id": "hash2",
          "value": "madam",
          "properties": { ... },
          "created_at": "..."
        }
      ],
      "count": 2,
      "filters_applied": {
        "is_palindrome": true,
        "min_length": 5
      }
    }
    ```
  * **Error Responses:**
      * `400 Bad Request`: Invalid query parameter values or types.

### 4\. Natural Language Filtering

Retrieves strings based on a natural language query.

  * **Endpoint:** `GET /strings/filter-by-natural-language`
  * **Query Parameter (Required):**
      * `query` (string): The natural language query.
  * **Example:** `GET /strings/filter-by-natural-language?query=all%20single%20word%20palindromic%20strings`
  * **Success Response (200 OK):**
    ```json
    {
      "data": [
        {
          "id": "hash1",
          "value": "Racecar",
          "properties": { ... },
          "created_at": "..."
        }
      ],
      "count": 1,
      "interpreted_query": {
        "original": "all single word palindromic strings",
        "parsed_filters": {
          "is_palindrome": true,
          "word_count": 1
        }
      }
    }
    ```
  * **Supported Query Examples:**
      * `"all single word palindromic strings"`
      * `"strings longer than 10 characters"`
      * `"strings containing the letter z"`
      * `"palindromic strings that contain the first vowel"`
  * **Error Responses:**
      * `400 Bad Request`: Missing `query` parameter or unable to parse.
      * `422 Unprocessable Entity`: Query parsed but resulted in conflicting filters (e.g., min\_length \> max\_length).

### 5\. Delete String

Deletes a specific string from the in-memory store.

  * **Endpoint:** `DELETE /strings/{string_value}`
  * **Example:** `DELETE /strings/Hello%20World`
  * **Success Response (204 No Content):**
      * (Empty response body)
  * **Error Responses:**
      * `404 Not Found`: String does not exist in the system.
