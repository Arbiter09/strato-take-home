// Command server runs the user access API.
package main

import (
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/Arbiter09/strato-take-home/backend/internal/api"
	"github.com/Arbiter09/strato-take-home/backend/internal/users"
)

func main() {
	// Local runs stay private to this machine. Hosting platforms set PORT and
	// need the server to accept outside connections.
	addr := "127.0.0.1:8080"
	if port := os.Getenv("PORT"); port != "" {
		addr = ":" + port
	}

	server := &http.Server{
		Addr:         addr,
		Handler:      api.NewHandler(users.Sample(), time.Now),
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 10 * time.Second,
		// Go's HTTP client keeps unused connections for 90 seconds. Waiting longer
		// means a proxy built on it never picks one this server just closed.
		IdleTimeout: 2 * time.Minute,
	}

	slog.Info("starting", "addr", addr)
	if err := server.ListenAndServe(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}
