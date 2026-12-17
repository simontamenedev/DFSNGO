"""Run every seed in order:  python -m app.scripts.seed"""
from app.scripts import seed_branches, seed_demo, seed_regions, seed_users


def run() -> None:
    seed_regions.run()
    seed_branches.run()  # needs regions
    seed_users.run()     # needs regions and branches
    seed_demo.run()      # needs regions and tenants

if __name__ == "__main__":
    run()
