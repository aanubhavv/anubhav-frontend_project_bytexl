"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { Music } from "lucide-react";
import { useTheme } from "next-themes";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";

// Define types for the Tetromino
interface Tetromino {
  shape: number[][];
  color: string;
}

interface TetrominoSet {
  [key: string]: Tetromino;
}

interface CurrentPiece {
  x: number;
  y: number;
  tetromino: Tetromino;
}

type Board = (string | 0)[][];

const TETROMINOS: TetrominoSet = {
  I: { shape: [[1, 1, 1, 1]], color: "#06b6d4" }, // cyan
  J: {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ],
    color: "#3b82f6",
  }, // blue
  L: {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ],
    color: "#f97316",
  }, // orange
  O: {
    shape: [
      [1, 1],
      [1, 1],
    ],
    color: "#eab308",
  }, // yellow
  S: {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ],
    color: "#22c55e",
  }, // green
  T: {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
    ],
    color: "#a855f7",
  }, // purple
  Z: {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ],
    color: "#ef4444",
  }, // red
};

const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;
const INITIAL_DROP_TIME = 800;
const SPEED_INCREASE_FACTOR = 0.95;

const createEmptyBoard = (): Board =>
  Array.from({ length: BOARD_HEIGHT }, () => Array(BOARD_WIDTH).fill(0));

const randomTetromino = (): Tetromino => {
  const keys = Object.keys(TETROMINOS);
  const randKey = keys[Math.floor(Math.random() * keys.length)];
  return TETROMINOS[randKey];
};

// Move calculateGhostPosition before any useCallback functions
const calculateGhostPosition = (
  currentPiece: CurrentPiece,
  board: Board,
  checkCollision: (x: number, y: number, shape: number[][]) => boolean
): number => {
  let ghostY = currentPiece.y;

  while (
    !checkCollision(currentPiece.x, ghostY + 1, currentPiece.tetromino.shape)
  ) {
    ghostY++;
  }

  return ghostY;
};

export default function Tetris() {
  const { theme } = useTheme();
  const [board, setBoard] = useState<Board>(createEmptyBoard());
  const [currentPiece, setCurrentPiece] = useState<CurrentPiece | null>(null);
  const [score, setScore] = useState<number>(0);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [dropTime, setDropTime] = useState<number>(INITIAL_DROP_TIME);
  const [level, setLevel] = useState<number>(1);
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);
  const [completedRows, setCompletedRows] = useState<number[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dropInterval = useRef<NodeJS.Timeout | null>(null);
  const [isSmallScreen, setIsSmallScreen] = useState<boolean>(false);

  // First, declare checkCollision and isValidMove
  const checkCollision = useCallback(
    (x: number, y: number, shape: number[][]) => {
      for (let row = 0; row < shape.length; row++) {
        for (let col = 0; col < shape[row].length; col++) {
          if (shape[row][col] !== 0) {
            const newX = x + col;
            const newY = y + row;
            if (
              newX < 0 ||
              newX >= BOARD_WIDTH ||
              newY >= BOARD_HEIGHT ||
              (newY >= 0 && board[newY][newX] !== 0)
            ) {
              return true;
            }
          }
        }
      }
      return false;
    },
    [board]
  );

  const isValidMove = useCallback(
    (x: number, y: number, shape: number[][]) => !checkCollision(x, y, shape),
    [checkCollision]
  );

  // Then declare the functions in the correct order
  const spawnNewPiece = useCallback(() => {
    const newPiece: CurrentPiece = {
      x: Math.floor(BOARD_WIDTH / 2) - 1,
      y: 0,
      tetromino: randomTetromino(),
    };
    if (checkCollision(newPiece.x, newPiece.y, newPiece.tetromino.shape)) {
      setGameOver(true);
    } else {
      setCurrentPiece(newPiece);
    }
  }, [checkCollision]);

  const clearLines = useCallback(
    (newBoard: Board) => {
      const linesCleared: number[] = [];
      const updatedBoard = newBoard.filter((row, index) => {
        if (row.every((cell) => cell !== 0)) {
          linesCleared.push(index);
          return false;
        }
        return true;
      });

      if (linesCleared.length > 0) {
        setCompletedRows(linesCleared);
        setTimeout(() => {
          const filledBoard: Board = [...updatedBoard];
          while (filledBoard.length < BOARD_HEIGHT) {
            filledBoard.unshift(Array(BOARD_WIDTH).fill(0));
          }
          setBoard(filledBoard);
          setCompletedRows([]);

          const newScore = score + linesCleared.length * 100;
          setScore(newScore);

          if (Math.floor(newScore / 500) > level - 1) {
            setLevel((prev) => prev + 1);
            setDropTime((prev) => prev * SPEED_INCREASE_FACTOR);
          }
        }, 500);
      }
    },
    [score, level]
  );

  // Then declare placePiece before hardDrop
  const placePiece = useCallback(() => {
    if (!currentPiece) return;
    const newBoard: Board = board.map((row) => [...row]);
    currentPiece.tetromino.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0) {
          const boardY = y + currentPiece.y;
          const boardX = x + currentPiece.x;
          if (
            boardY >= 0 &&
            boardY < BOARD_HEIGHT &&
            boardX >= 0 &&
            boardX < BOARD_WIDTH
          ) {
            newBoard[boardY][boardX] = currentPiece.tetromino.color;
          }
        }
      });
    });
    setBoard(newBoard);
    clearLines(newBoard);
    spawnNewPiece();
  }, [currentPiece, board, clearLines, spawnNewPiece]);

  // Replace the existing hardDrop function with this updated version
  const hardDrop = useCallback(() => {
    if (!currentPiece) return;

    const ghostY = calculateGhostPosition(currentPiece, board, checkCollision);
    // Update the piece position and immediately place it
    const newBoard: Board = board.map((row) => [...row]);
    currentPiece.tetromino.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0) {
          const boardY = y + ghostY;
          const boardX = x + currentPiece.x;
          if (
            boardY >= 0 &&
            boardY < BOARD_HEIGHT &&
            boardX >= 0 &&
            boardX < BOARD_WIDTH
          ) {
            newBoard[boardY][boardX] = currentPiece.tetromino.color;
          }
        }
      });
    });

    setBoard(newBoard);
    clearLines(newBoard);
    spawnNewPiece();
  }, [currentPiece, board, checkCollision, clearLines, spawnNewPiece]);

  const moveDown = useCallback(() => {
    if (!currentPiece) return;
    if (
      isValidMove(
        currentPiece.x,
        currentPiece.y + 1,
        currentPiece.tetromino.shape
      )
    ) {
      setCurrentPiece((prev) => (prev ? { ...prev, y: prev.y + 1 } : null));
    } else {
      placePiece();
    }
  }, [currentPiece, isValidMove, placePiece]);

  const moveLeft = useCallback(() => {
    if (
      currentPiece &&
      isValidMove(
        currentPiece.x - 1,
        currentPiece.y,
        currentPiece.tetromino.shape
      )
    ) {
      setCurrentPiece((prev) => (prev ? { ...prev, x: prev.x - 1 } : null));
    }
  }, [currentPiece, isValidMove]);

  const moveRight = useCallback(() => {
    if (
      currentPiece &&
      isValidMove(
        currentPiece.x + 1,
        currentPiece.y,
        currentPiece.tetromino.shape
      )
    ) {
      setCurrentPiece((prev) => (prev ? { ...prev, x: prev.x + 1 } : null));
    }
  }, [currentPiece, isValidMove]);

  const rotate = useCallback(() => {
    if (!currentPiece) return;
    const rotated = currentPiece.tetromino.shape[0].map((_, i) =>
      currentPiece.tetromino.shape.map((row) => row[i]).reverse()
    );
    let newX = currentPiece.x;
    let newY = currentPiece.y;

    if (!isValidMove(newX, newY, rotated)) {
      if (isValidMove(newX - 1, newY, rotated)) {
        newX -= 1;
      } else if (isValidMove(newX + 1, newY, rotated)) {
        newX += 1;
      } else if (isValidMove(newX, newY - 1, rotated)) {
        newY -= 1;
      } else {
        return;
      }
    }

    setCurrentPiece((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        x: newX,
        y: newY,
        tetromino: { ...prev.tetromino, shape: rotated },
      };
    });

    if (isValidMove(newX, newY + 1, rotated) && newY + 1 < BOARD_HEIGHT) {
      setCurrentPiece((prev) => (prev ? { ...prev, y: prev.y + 1 } : null));
    }
  }, [currentPiece, isValidMove]);

  useEffect(() => {
    if (!currentPiece && !gameOver) {
      spawnNewPiece();
    }
  }, [currentPiece, gameOver, spawnNewPiece]);

  useEffect(() => {
    if (!gameOver) {
      dropInterval.current = setInterval(moveDown, dropTime);
    }
    return () => {
      if (dropInterval.current) {
        clearInterval(dropInterval.current);
      }
    };
  }, [moveDown, gameOver, dropTime]);

  // Modify the useEffect for keyboard handling to include spacebar
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (gameOver) return;
      switch (
        e.key.toLowerCase() // Convert to lowercase to handle both cases
      ) {
        case "arrowleft":
        case "a":
          moveLeft();
          break;
        case "arrowright":
        case "d":
          moveRight();
          break;
        case "arrowdown":
        case "s":
          moveDown();
          break;
        case "arrowup":
        case "w":
          rotate();
          break;
        case " ": // Spacebar
          e.preventDefault(); // Prevent page scrolling
          hardDrop();
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [moveLeft, moveRight, moveDown, rotate, hardDrop, gameOver]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = 0.5;
      audioRef.current.loop = true;
      if (!gameOver && isMusicPlaying) {
        audioRef.current
          .play()
          .catch((error) => console.error("Audio playback failed:", error));
      } else {
        audioRef.current.pause();
      }
    }
  }, [gameOver, isMusicPlaying]);

  useEffect(() => {
    const checkScreenSize = () => {
      setIsSmallScreen(window.innerWidth < 768); // 768px is typical tablet breakpoint
    };

    checkScreenSize(); // Check on initial load
    window.addEventListener("resize", checkScreenSize);

    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  const resetGame = () => {
    setBoard(createEmptyBoard());
    setCurrentPiece(null);
    setScore(0);
    setGameOver(false);
    setDropTime(INITIAL_DROP_TIME);
    setLevel(1);
    setCompletedRows([]);
    if (dropInterval.current) {
      clearInterval(dropInterval.current);
    }
  };

  // Replace the existing renderCell function
  const renderCell = (
    x: number,
    y: number
  ): { color: string | 0; isGhost: boolean } => {
    // Check if cell is occupied by current piece
    const isCellOccupiedByCurrentPiece =
      currentPiece &&
      y >= currentPiece.y &&
      y < currentPiece.y + currentPiece.tetromino.shape.length &&
      x >= currentPiece.x &&
      x < currentPiece.x + currentPiece.tetromino.shape[0].length &&
      currentPiece.tetromino.shape[y - currentPiece.y]?.[x - currentPiece.x];

    if (isCellOccupiedByCurrentPiece) {
      return { color: currentPiece.tetromino.color, isGhost: false };
    }

    // Calculate and render ghost piece
    if (currentPiece) {
      const ghostY = calculateGhostPosition(
        currentPiece,
        board,
        checkCollision
      );
      const isCellOccupiedByGhost =
        y >= ghostY &&
        y < ghostY + currentPiece.tetromino.shape.length &&
        x >= currentPiece.x &&
        x < currentPiece.x + currentPiece.tetromino.shape[0].length &&
        currentPiece.tetromino.shape[y - ghostY]?.[x - currentPiece.x];

      if (isCellOccupiedByGhost && !isCellOccupiedByCurrentPiece) {
        return {
          color: theme === "dark" ? "#404955" : "#d1d5db",
          isGhost: false,
        };
      }
    }

    return { color: board[y][x], isGhost: false };
  };

  const toggleMusic = () => {
    setIsMusicPlaying(!isMusicPlaying);
  };

  if (isSmallScreen) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center">
        <Link href="/" className="absolute top-4 left-8">
          <span className="font-bold">BigMid</span>
        </Link>
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <h1 className="text-4xl font-bold mb-6">Tetris</h1>
        <div className="max-w-md">
          <p className="text-xl mb-4">⚠️ Desktop Required</p>
          <p className="text-gray-600 dark:text-gray-400">
            Sorry, this game requires a laptop or desktop computer to play.
            Please switch to a larger screen device for the best experience.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9029978359035039"
          crossOrigin="anonymous"
        ></script>
      </head>
      <Link href="/" className="absolute top-4 left-8">
        <span className="font-bold">BigMid</span>
      </Link>
      {/* Theme toggle in top right corner */}
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      {/* Main content */}
      <div
        className={`flex flex-col items-center justify-center min-h-screen ${
          theme === "dark"
            ? "bg-gray-900 text-white"
            : "bg-gray-100 text-gray-900"
        }`}
      >
        <h1 className="text-4xl font-bold mb-4">Tetris</h1>
        <div
          className={`${
            theme === "dark" ? "bg-gray-800" : "bg-white"
          } p-4 rounded-lg shadow-lg`}
        >
          <div
            className={`grid ${
              theme === "dark" ? "bg-gray-700" : "bg-gray-300"
            }`}
            style={{
              gridTemplateColumns: `repeat(${BOARD_WIDTH}, 1fr)`,
              width: `${BOARD_WIDTH * 20}px`,
              height: `${BOARD_HEIGHT * 20}px`,
              border:
                theme === "dark" ? "1px solid #374151" : "1px solid #e5e7eb",
            }}
          >
            {board.map((row, y) =>
              row.map((_, x) => (
                <AnimatePresence key={`${y}-${x}`}>
                  <motion.div
                    initial={false}
                    animate={{
                      opacity: completedRows.includes(y) ? 0 : 1,
                      scale: completedRows.includes(y) ? 1.1 : 1,
                    }}
                    transition={{ duration: 0.3 }}
                    className={`w-5 h-5 ${
                      !renderCell(x, y).color
                        ? theme === "dark"
                          ? "bg-gray-600"
                          : "bg-gray-100"
                        : ""
                    }`}
                    style={{
                      border:
                        theme === "dark"
                          ? "1px solid #374151"
                          : "1px solid #e5e7eb",
                      backgroundColor: renderCell(x, y).color || undefined,
                    }}
                  />
                </AnimatePresence>
              ))
            )}
          </div>
        </div>
        <div className="mt-4 text-xl font-bold">Score: {score}</div>
        <div className="mt-2 text-lg">Level: {level}</div>
        <div
          className={`mt-2 text-sm ${
            theme === "dark" ? "text-gray-400" : "text-gray-600"
          }`}
        >
          Press Up Arrow or W to rotate the block
        </div>
        <div
          className={`mt-2 text-sm ${
            theme === "dark" ? "text-gray-400" : "text-gray-600"
          }`}
        >
          Press spacebar to drop the block
        </div>
        {gameOver && (
          <div className="mt-4 text-2xl font-bold text-red-600">Game Over!</div>
        )}
        <div className="flex gap-4 mt-4">
          <Button onClick={resetGame}>
            {gameOver ? "Play Again" : "Reset Game"}
          </Button>
          <Button onClick={toggleMusic}>
            <Music className="w-4 h-4 mr-2" />
            {isMusicPlaying ? "Stop Music" : "Play Music"}
          </Button>
        </div>
        <audio
          ref={audioRef}
          src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Tetris-kxnh5j7hpNEcFspAndlU2huV5n6dvk.mp3"
        />
      </div>
    </div>
  );
}
