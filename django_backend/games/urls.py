from django.urls import path
from .views import GenerateGameAPIView

urlpatterns = [
    path('generate/', GenerateGameAPIView.as_view(), name='generate_game'),
]
