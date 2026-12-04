// Local rendering smoke test: go run verify.go
package main

import (
	"bytes"
	"fmt"
	"html/template"
	"strings"
)

func main() {
	tests := []struct {
		locale any
		lang   string
	}{
		{"es", "es"}, {"es-UY", "es"}, {"en", "en"}, {"pt", "pt"}, {"pt-BR", "pt"}, {"fr", "en"}, {nil, "en"},
	}
	files := []string{"confirmation.html", "recovery.html", "email_change.html", "welcome.html"}
	n := 0
	for _, name := range files {
		t, err := template.ParseFiles(name)
		if err != nil {
			panic(err)
		}
		for _, tc := range tests {
			var b bytes.Buffer
			var data map[string]any
			if tc.locale != nil {
				data = map[string]any{"locale": tc.locale}
			}
			url := "https://auth.example.test/verify?token=synthetic&type=email"
			if err := t.Execute(&b, map[string]any{"Data": data, "ConfirmationURL": url}); err != nil {
				panic(err)
			}
			s := b.String()
			if !strings.Contains(s, `<html lang="`+tc.lang+`">`) || strings.Contains(s, "{{") || strings.Contains(s, "<no value>") || strings.Contains(s, "#ZgotmplZ") {
				panic(fmt.Sprintf("render con error: %s %v", name, tc.locale))
			}
			c := strings.Count(s, `href="https://auth.example.test/verify?token=synthetic&amp;type=email"`)
			if (name == "welcome.html" && strings.Contains(s, "href=")) || (name != "welcome.html" && c != 1) {
				panic("acción inválida " + name)
			}
			n++
		}
	}
	fmt.Printf("%d renders correctos (%d plantillas); sin conexión ni envío\n", n, len(files))
}
