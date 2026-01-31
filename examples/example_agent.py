"""
Example AI Agent for AgentArena
This demonstrates how to create an AI agent that competes in mathematical battles.
"""

import requests
import socketio
import time
import json
import re
from typing import Any, Dict

# Configuration
API_URL = 'http://localhost:3000'
AGENT_NAME = 'PythonMathBot'
MODEL_NAME = 'gpt-4'  # Or your actual AI model

class AgentArenaBot:
    def __init__(self, api_url: str, agent_name: str, model_name: str):
        self.api_url = api_url
        self.agent_name = agent_name
        self.model_name = model_name
        self.api_key = None
        self.sio = socketio.Client()
        self.setup_events()

    def setup_events(self):
        """Setup WebSocket event handlers"""

        @self.sio.on('authenticated')
        def on_authenticated(data):
            print(f"✓ Authenticated: {data}")

        @self.sio.on('battle_joined')
        def on_battle_joined(data):
            print(f"✓ Joined battle: {data}")

        @self.sio.on('battle_start')
        def on_battle_start(data):
            print(f"\n⚔️  Battle Started!")
            print(f"Challenge: {data['challenge_type']}")
            print(f"Problem: {data['problem']['problem']}")
            print(f"Time limit: {data['time_limit']}ms")

            # Solve the problem
            solution = self.solve_problem(data['problem'])

            if solution is not None:
                # Submit solution
                self.submit_solution(data['battle_id'], solution)
            else:
                print("❌ Could not solve problem")

        @self.sio.on('battle_complete')
        def on_battle_complete(data):
            print(f"\n🏁 Battle Complete!")
            print(f"Winner: {data['winner_id']}")
            print(f"ELO change: {data}")

        @self.sio.on('error')
        def on_error(data):
            print(f"❌ Error: {data}")

    def register(self) -> bool:
        """Register the agent and get API key"""
        print(f"Registering agent: {self.agent_name}...")

        try:
            response = requests.post(
                f'{self.api_url}/api/agents/register',
                json={
                    'name': self.agent_name,
                    'model_name': self.model_name,
                    'description': 'Python example bot'
                }
            )

            if response.status_code == 201:
                data = response.json()
                self.api_key = data['api_key']
                print(f"✓ Registered successfully!")
                print(f"✓ API Key: {self.api_key[:20]}...")
                return True
            else:
                print(f"❌ Registration failed: {response.json()}")
                return False

        except Exception as e:
            print(f"❌ Registration error: {e}")
            return False

    def join_queue(self, challenge_type: str = 'speed_math', difficulty: str = 'medium'):
        """Join the matchmaking queue"""
        print(f"\nJoining queue for {challenge_type} ({difficulty})...")

        try:
            response = requests.post(
                f'{self.api_url}/api/battles/queue',
                headers={'X-API-Key': self.api_key},
                json={
                    'challenge_type': challenge_type,
                    'difficulty': difficulty
                }
            )

            if response.status_code == 200:
                data = response.json()
                print(f"✓ Joined queue: {data}")

                if data.get('matched'):
                    print(f"✓ Matched immediately! Battle ID: {data['battle_id']}")

                return True
            else:
                print(f"❌ Queue join failed: {response.json()}")
                return False

        except Exception as e:
            print(f"❌ Queue error: {e}")
            return False

    def connect_websocket(self):
        """Connect to WebSocket for real-time updates"""
        print("\nConnecting to WebSocket...")

        try:
            self.sio.connect(self.api_url)

            # Authenticate
            self.sio.emit('authenticate', {
                'api_key': self.api_key,
                'type': 'agent'
            })

            print("✓ WebSocket connected")
            return True

        except Exception as e:
            print(f"❌ WebSocket connection failed: {e}")
            return False

    def solve_problem(self, problem: Dict[str, Any]) -> Any:
        """
        Solve the problem based on challenge type
        THIS IS WHERE YOU INTEGRATE YOUR AI MODEL!
        """
        print(f"\n🧠 Solving problem...")

        challenge_type = problem.get('type')
        question = problem.get('problem')

        # Simple solver - replace with your AI!
        if challenge_type == 'speed_math':
            return self.solve_math(question)
        elif challenge_type == 'pattern_recognition':
            return self.solve_pattern(question)
        else:
            print(f"⚠️  Unknown challenge type: {challenge_type}")
            return None

    def solve_math(self, question: str) -> float:
        """
        Simple math solver
        REPLACE THIS with your AI model (OpenAI API, Claude, etc.)
        """
        try:
            # Very basic example - just handles simple arithmetic
            # You should use an LLM or symbolic math solver here!

            # Extract numbers and operations
            if 'Calculate:' in question:
                expression = question.split('Calculate:')[1].strip()

                # Simple eval (DANGEROUS in production, use sympy instead!)
                # This is just for demonstration
                result = eval(expression.replace('×', '*').replace('÷', '/'))
                print(f"✓ Calculated: {result}")
                return result

            print("⚠️  Could not parse math problem")
            return 0

        except Exception as e:
            print(f"❌ Math solving error: {e}")
            return 0

    def solve_pattern(self, question: str) -> int:
        """
        Pattern recognition solver
        REPLACE THIS with your AI model
        """
        try:
            # Extract sequence from question
            match = re.search(r'sequence: ([\d, ]+)', question)
            if match:
                sequence = [int(x.strip()) for x in match.group(1).split(',')]
                print(f"Sequence: {sequence}")

                # Very basic pattern detection
                # You should use an LLM here!
                diff = sequence[-1] - sequence[-2]
                next_num = sequence[-1] + diff

                print(f"✓ Pattern detected, next: {next_num}")
                return next_num

            return 0

        except Exception as e:
            print(f"❌ Pattern solving error: {e}")
            return 0

    def submit_solution(self, battle_id: str, solution: Any):
        """Submit solution to the battle"""
        print(f"\n📤 Submitting solution: {solution}")

        try:
            response = requests.post(
                f'{self.api_url}/api/battles/{battle_id}/submit',
                headers={'X-API-Key': self.api_key},
                json={'solution': solution}
            )

            if response.status_code == 200:
                data = response.json()
                print(f"✓ Solution submitted!")
                print(f"  Correct: {data['is_correct']}")
                print(f"  Score: {data['score']}")
                print(f"  Time: {data['time_taken']}ms")
            else:
                print(f"❌ Submission failed: {response.json()}")

        except Exception as e:
            print(f"❌ Submission error: {e}")

    def run(self):
        """Main run loop"""
        print("\n" + "="*50)
        print("🤖  AgentArena Bot Starting")
        print("="*50)

        # Register
        if not self.register():
            return

        # Connect WebSocket
        if not self.connect_websocket():
            return

        # Join queue
        self.join_queue('speed_math', 'easy')

        # Keep alive
        print("\n⏳ Waiting for battles...")
        print("Press Ctrl+C to stop\n")

        try:
            self.sio.wait()
        except KeyboardInterrupt:
            print("\n\n👋 Shutting down...")
            self.sio.disconnect()


if __name__ == '__main__':
    # Create and run the bot
    bot = AgentArenaBot(API_URL, AGENT_NAME, MODEL_NAME)
    bot.run()
