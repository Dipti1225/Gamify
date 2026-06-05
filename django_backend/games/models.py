from django.db import models

class GameMap(models.Model):
    prompt = models.TextField()
    game_theme = models.JSONField()
    game_elements = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Game Map - {self.prompt[:30]}"
